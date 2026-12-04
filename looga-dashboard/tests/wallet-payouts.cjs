const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.resolve(__dirname,'..','lib')
const cache = new Map()
function load(file) {
  const full = path.resolve(root,file)
  if (cache.has(full)) return cache.get(full).exports
  const mod={exports:{}}
  cache.set(full,mod)
  const code=ts.transpileModule(fs.readFileSync(full,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
  new Function('module','exports','require',code)(mod,mod.exports,request=>{
    assert.ok(request.startsWith('.'),request)
    return load(path.resolve(path.dirname(full),request+'.ts'))
  })
  return mod.exports
}
const {presentPayoutHistory,payoutTimeline}=load('wallet/payout-history.ts')
const {adaptPayout}=load('wallet/adapter.ts')
const fetchedAt='2026-12-03T12:00:00Z'
function raw(id,status='pending',amount=100000,method='wave',created_at='2026-12-01T10:00:00Z'){
  return {id,status,amount,method,created_at,reviewed_at:status==='pending'?null:'2026-12-02T10:00:00Z',paid_at:status==='paid'?'2026-12-03T10:00:00Z':null,phone_number:'0700004821',bank_details:{holder:'SECRET HOLDER',bank:'SECRET BANK',account:'CI0000005629'},admin_note:'SECRET NOTE'}
}
const rows=[adaptPayout(raw('b','approved',250000)),adaptPayout(raw('a','pending',150000,'orange_money')),adaptPayout(raw('c','paid',500000,'bank_transfer')),adaptPayout(raw('d','rejected',75000,'mtn_momo'))]
const data=(payouts=rows,capability='available')=>({fetchedAt,payouts,capabilities:{payoutHistory:capability}})
const ready=(payouts=rows,capability='available')=>presentPayoutHistory({state:'ready',data:data(payouts,capability)})
test('four statuses and three groups, exact gross totals, stable tie order, no mutation',()=>{
  const frozen=Object.freeze(rows.map(r=>Object.freeze({...r})))
  const view=ready(frozen)
  assert.equal(view.state,'ready');assert.deepEqual(view.groups.progress.map(r=>r.id),['a','b'])
  assert.deepEqual(view.totals,{progress:{count:2,grossAmount:400000},paid:{count:1,grossAmount:500000},rejected:{count:1,grossAmount:75000}})
  assert.equal(frozen[0].id,'b')
})
test('privacy projection: no raw account, holder or administrative note',()=>{
  const view=ready()
  assert.doesNotMatch(JSON.stringify(view),/SECRET|0700004821|CI0000005629/)
  assert.equal(view.groups.paid[0].maskedDestination,'•••• 5629')
  assert.equal(view.groups.progress[0].maskedDestination,'•••• 4821')
  for(const maskedDestination of ['0700004821','•••• 12345','•••• abcd','•••• 1234\n'])assert.equal(ready([{...rows[0],maskedDestination}]).groups.progress[0].maskedDestination,null)
})
test('preserve gross, suppress incorrect or absent estimates, never invent actual net',()=>{
  const row=ready().groups.paid[0]
  assert.equal(row.grossAmount,500000);assert.equal(row.estimatedCommission,40000);assert.equal(row.estimatedNet,460000)
  for(const patch of [{estimatedCommission:null},{estimatedNet:1},{estimatedCommission:0}]){
    const r=ready([{...rows[0],...patch}]).groups.progress[0]
    assert.equal(r.grossAmount,250000);assert.equal(r.estimatedCommission,null);assert.equal(r.estimatedNet,null)
  }
})
test('timeline uses status and actual dates, missing dates never synthesized',()=>{
  const view=ready()
  assert.deepEqual(payoutTimeline(view.groups.progress[0]).map(s=>s.state),['done','waiting','waiting'])
  assert.deepEqual(payoutTimeline(view.groups.progress[1]).map(s=>s.state),['done','done','waiting'])
  assert.deepEqual(payoutTimeline(view.groups.rejected[0]).map(s=>s.state),['done','rejected'])
  const r=ready([{...rows[2],reviewedAt:null,paidAt:null}]).groups.paid[0]
  assert.deepEqual(payoutTimeline(r).map(s=>s.date),[r.createdAt,null,null])
})
test('explicit permission, loading and failed refresh, empty distinct from unavailable',()=>{
  assert.equal(ready([], 'available').state,'empty')
  assert.equal(ready([]).totals.progress.grossAmount,0)
  assert.deepEqual(ready(rows,'restricted'),{state:'restricted'})
  assert.deepEqual(ready(rows,'unavailable'),{state:'unavailable'})
  assert.deepEqual(presentPayoutHistory({state:'ready',data:{...data(),capabilities:{}}}),{state:'unavailable'})
  for(const state of ['loading','restricted','unavailable'])assert.deepEqual(presentPayoutHistory({state,message:'SECRET',previous:data()}),{state})
  assert.equal(presentPayoutHistory({state:'refreshing',previous:data()}).state,'refreshing')
})
test('malformed dates, duplicates, unknown statuses and amounts fail closed',()=>{
  for(const patch of [{id:''},{id:' a'},{grossAmount:0},{grossAmount:-1},{grossAmount:1.5},{grossAmount:Number.MAX_SAFE_INTEGER+1},{method:'unknown'},{status:'unknown'},{createdAt:'bad'},{createdAt:'2026-12-04T10:00:00Z'},{reviewedAt:'2026-11-30T10:00:00Z'},{paidAt:'2026-12-03T10:00:00Z'}])assert.deepEqual(ready([{...rows[0],...patch}]),{state:'invalid'})
  assert.deepEqual(ready([rows[0],rows[0]]),{state:'invalid'})
  assert.deepEqual(ready([null]),{state:'invalid'})
  assert.deepEqual(ready([{...rows[2],paidAt:'2026-12-01T11:00:00Z'}]),{state:'invalid'})
  assert.deepEqual(presentPayoutHistory({state:'ready',data:{...data(),fetchedAt:'bad'}}),{state:'invalid'})
})
test('overflow aggregates unavailable while independent valid rows remain visible',()=>{
  const huge=Number.MAX_SAFE_INTEGER
  const view=ready([{...rows[0],grossAmount:huge},{...rows[1],grossAmount:huge}])
  assert.equal(view.state,'ready');assert.equal(view.totals.progress.grossAmount,null);assert.equal(view.groups.progress.length,2)
})
