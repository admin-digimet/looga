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
const {presentTransactions,journalAmount,transactionTime}=load('wallet/transactions.ts')
const row=(id,type='ticket_sale',status='completed',amount=25000,occurredAt='2026-12-02T11:00:00Z')=>({id,type,status,amount,occurredAt,direction:type==='ticket_sale'?'in':'out',label:'secret phone 0700000000',eventId:'secret-event',source:'secret-source'})
const rows=[row('a'),row('b','payout','pending',150000,'2026-12-01T23:30:00-01:00'),row('c','refund','completed',10000,'2026-12-01T21:00:00Z'),row('d','commission','cancelled',500,'2026-12-01T19:00:00Z')]
const data=(transactions=rows,capability='available')=>({source:'preview',transactions,capabilities:{transactionHistory:capability},fetchedAt:'2026-12-03T12:00:00Z'})
const ready=(transactions=rows,capability='available')=>presentTransactions({state:'ready',data:data(transactions,capability)})
test('deterministic UTC Abidjan grouping, stable ties, no source mutation',()=>{
  const snapshot=Object.freeze([...rows, row('0')].map(Object.freeze))
  const view=ready(snapshot)
  assert.equal(view.count,5);assert.deepEqual(view.days.map(d=>d.date),['2026-12-02','2026-12-01'])
  assert.deepEqual(view.days[0].rows.map(r=>r.key),['0','a','b'])
  assert.equal(snapshot[0].id,'a')
  assert.equal(transactionTime(rows[1].occurredAt),'00:30')
})
test('confirmed direction signed; non-final operations never shown as confirmed funds',()=>{
  const r=ready().days.flatMap(d=>d.rows)
  assert.ok(journalAmount(r[0]).startsWith('+'))
  assert.ok(journalAmount(r[2]).startsWith('−'))
  assert.ok(!/^[+−]/.test(journalAmount(r[1])))
  assert.ok(!/^[+−]/.test(journalAmount(r[3])))
  assert.ok(!/^[+−]/.test(journalAmount(ready([row('f','payout','failed')]).days[0].rows[0])))
})
test('privacy: only allowlisted fields, no raw labels, destinations or source metadata',()=>{
  const view=ready([{...rows[0],phone_number:'secret phone',bank_details:{account:'secret account'}}])
  assert.doesNotMatch(JSON.stringify(view),/secret/)
  assert.deepEqual(Object.keys(view.days[0].rows[0]).sort(),['amount','direction','key','occurredAt','status','type'])
})
test('explicit capability required; empty distinct from unavailable',()=>{
  assert.equal(ready([]).state,'empty')
  for(const cap of ['unavailable','restricted',null]) assert.equal(ready(rows,cap).state,cap==='restricted'?'restricted':'unavailable')
  assert.equal(presentTransactions({state:'ready',data:{...data(),capabilities:{}}}).state,'unavailable')
})
test('restricted, loading and failed refresh hide all rows; valid refresh preserves previous',()=>{
  for(const state of [{state:'loading'},{state:'unavailable',previous:data(),message:'secret'},{state:'restricted',message:'secret'}]){
    const view=presentTransactions(state);assert.deepEqual(view,{state:state.state})
  }
  assert.equal(presentTransactions({state:'refreshing',previous:data()}).count,4)
  assert.deepEqual(presentTransactions({state:'refreshing',previous:data(rows,'restricted')}),{state:'restricted'})
})
test('malformed and duplicate entries fail closed without partial history',()=>{
  for(const patch of [{id:''},{id:' a'},{amount:0},{amount:-1},{amount:1.5},{amount:Number.MAX_SAFE_INTEGER+1},{amount:'100'},{type:'unknown'},{status:'unknown'},{direction:'out'},{occurredAt:'2026-02-30T00:00:00Z'},{occurredAt:'2026-12-04T12:00:00Z'}]){
    assert.deepEqual(ready([{...rows[0],...patch},rows[1]]),{state:'invalid'})
  }
  assert.deepEqual(ready([rows[0],rows[0]]),{state:'invalid'})
  assert.deepEqual(ready([null]),{state:'invalid'})
  assert.deepEqual(ready(null),{state:'invalid'})
  assert.deepEqual(presentTransactions({state:'ready',data:{...data(),fetchedAt:'bad'}}),{state:'invalid'})
})
test('no inference from balance or payout requests; no commission synthesized',()=>{
  assert.equal(presentTransactions({state:'ready',data:{...data([]),payouts:[{grossAmount:10000,status:'paid'}],balance:{state:'available',value:{grossRevenue:200000}}}}).state,'empty')
})
