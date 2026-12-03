const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.join(__dirname, '..', 'lib', 'wallet')
const allowed = ['adapter','selectors','formatters','types','validation','../payouts']
const cache = new Map()
function load(name) {
  assert.ok(allowed.includes(name), name)
  if (cache.has(name)) return cache.get(name)
  const module = { exports: {} }
  const source = fs.readFileSync(path.join(root,name+'.ts'),'utf8')
  const code = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
  new Function('module','exports','require',code)(module,module.exports,dep=>load(dep === '../payouts' ? dep : dep.replace(/^\.\//,'')))
  cache.set(name,module.exports)
  return module.exports
}
const row = (patch={}) => ({ id:'p1',amount:1000,method:'wave',phone_number:'+225 07 00 00 12 34',bank_details:null,status:'pending',admin_note:null,reviewed_at:null,paid_at:null,created_at:'2026-12-03T12:00:00Z',...patch })

const { adaptBalance, adaptPayout }=load('adapter')
const { groupPayoutsByStatus, groupPayoutsByMonth, getBalanceDistribution, getRecentActivity }=load('selectors')
const { formatXof, formatWalletDate }=load('formatters')
const view=(patch={})=>adaptPayout(row(patch))
test('status buckets separate gross amounts including rejected and empty buckets',()=>{
  const rows=[view({amount:100}),view({id:'p2',amount:200,status:'paid'}),view({id:'p3',amount:300,status:'rejected'})]
  assert.deepEqual(groupPayoutsByStatus(rows),{pending:{count:1,grossAmount:100},approved:{count:0,grossAmount:0},paid:{count:1,grossAmount:200},rejected:{count:1,grossAmount:300}})
})
test('aggregation overflow remains unavailable',()=>{
  const rows=[view({amount:Number.MAX_SAFE_INTEGER}),view({id:'p2',amount:1})]
  assert.deepEqual(groupPayoutsByStatus(rows).pending,{count:2,grossAmount:null})
  assert.equal(groupPayoutsByMonth(rows)[0].grossAmount,null)
})
test('month groups use request date in Abidjan, separate statuses, no invented months',()=>{
  const rows=[view({created_at:'2026-12-01T00:30:00+01:00'}),view({id:'p2',created_at:'2026-12-01T00:30:00Z'}),view({id:'p3',status:'paid'})]
  assert.deepEqual(groupPayoutsByMonth(rows),[
    {month:'2026-11',status:'pending',count:1,grossAmount:1000},
    {month:'2026-12',status:'pending',count:1,grossAmount:1000},
    {month:'2026-12',status:'paid',count:1,grossAmount:1000}
  ])
  assert.deepEqual(groupPayoutsByMonth([]),[])
  assert.equal(groupPayoutsByMonth([{...rows[0],createdAt:'invalid'}]),null)
})
test('distribution uses gross values and blocks unreconciled or unavailable data',()=>{
  assert.deepEqual(getBalanceDistribution(adaptBalance({revenue_total:1000,paid_out:100,locked:200,available:700})),{grossRevenue:1000,grossWithdrawn:100,grossReserved:200,grossAvailable:700})
  assert.equal(getBalanceDistribution(adaptBalance({revenue_total:1000,paid_out:100,locked:200,available:600})),null)
  assert.equal(getBalanceDistribution(adaptBalance(null)),null)
})
test('recent activity deterministic, nonmutating, limits validated',()=>{
  const rows=Object.freeze([view({id:'z',created_at:'2026-11-01T00:00:00Z'}),view({id:'b'}),view({id:'a'})])
  assert.deepEqual(getRecentActivity(rows,2).map(r=>r.id),['a','b'])
  assert.deepEqual(rows.map(r=>r.id),['z','b','a'])
  assert.deepEqual(getRecentActivity(rows,-1),[])
  assert.deepEqual(getRecentActivity(rows,0),[])
})
test('formatting distinguishes zero, invalid and missing values',()=>{
  assert.equal(formatXof(0),'0 FCFA')
  assert.equal(formatXof(1000000).replace(/\s/g,' '),'1 000 000 FCFA')
  for(const input of [null,undefined,-1,0.2,'100',Infinity]) assert.equal(formatXof(input),'—')
  assert.equal(formatWalletDate(null),'—')
  assert.equal(formatWalletDate('2026-02-30T00:00:00Z'),'—')
  assert.match(formatWalletDate('2026-12-01T00:30:00+01:00'),/30.*nov.*2026/)
})
