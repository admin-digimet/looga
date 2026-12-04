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
const {presentOverview,distributionShares}=load('wallet/overview.ts')
const {adaptBalance,adaptPayout}=load('wallet/adapter.ts')
const caps={balance:'available',payoutHistory:'available',financialCharts:'available'}
const balance=adaptBalance({revenue_total:2500000,paid_out:1000000,locked:250000,available:1250000})
const row=(id,amount,date,status='paid')=>adaptPayout({id,amount,created_at:date,method:'wave',status,phone_number:null,bank_details:null,admin_note:'private',reviewed_at:null,paid_at:null})
const payouts=[row('a',100,'2026-07-02T12:00:00Z'),row('b',200,'2026-10-02T12:00:00Z'),row('c',300,'2026-11-02T12:00:00Z','pending'),row('d',400,'2026-11-03T12:00:00Z','rejected'),row('e',500,'2026-11-04T12:00:00Z'),row('f',600,'2026-12-01T12:00:00Z')]
const snapshot=(changes={})=>({source:'preview',balance,payouts,transactions:[],capabilities:caps,fetchedAt:'2026-12-03T12:00:00Z',...changes})
const ready=(data=snapshot(),period=6)=>presentOverview({state:'ready',data},period)
test('gross KPIs reconcile and shares match without another commission',()=>{
  const v=ready().balance
  assert.deepEqual(v.value,{grossRevenue:2500000,grossWithdrawn:1000000,grossReserved:250000,grossAvailable:1250000})
  assert.deepEqual(distributionShares(v.value),[50,40,10])
})
test('zero funds do not imply no requests; zero distribution has no denominator',()=>{
  const v=ready(snapshot({balance:adaptBalance({revenue_total:0,paid_out:0,locked:0,available:0})}))
  assert.equal(v.balance.value.grossAvailable,0)
  assert.equal(distributionShares(v.balance.value),null)
  assert.equal(v.recent.state,'ready')
})
test('inconsistent balance suppresses distribution independently of authorized history',()=>{
  const v=ready(snapshot({balance:adaptBalance({revenue_total:100,paid_out:20,locked:20,available:61})}))
  assert.equal(v.balance.state,'inconsistent');assert.equal(v.recent.state,'ready')
})
test('chart uses calendar periods in Abidjan and observed months only',()=>{
  assert.deepEqual(ready().chart.value,{months:[{month:'2026-07',amount:100},{month:'2026-10',amount:200},{month:'2026-11',amount:1200},{month:'2026-12',amount:600}],total:2100})
  assert.deepEqual(ready(snapshot(),3).chart.value,{months:[{month:'2026-10',amount:200},{month:'2026-11',amount:1200},{month:'2026-12',amount:600}],total:2000})
})
test('recent history limited to five, ordered and excludes notes and destinations',()=>{
  const v=ready().recent.value
  assert.deepEqual(v.map(r=>r.id),['f','e','d','c','b'])
  assert.deepEqual(Object.keys(v[0]).sort(),['amount','date','id','status'])
})
test('each capability gates its own block, including charts and payout history',()=>{
  let v=ready(snapshot({capabilities:{...caps,financialCharts:'unavailable'}}))
  assert.equal(v.chart.state,'unavailable');assert.equal(v.recent.state,'ready')
  v=ready(snapshot({capabilities:{...caps,payoutHistory:'restricted'}}))
  assert.equal(v.chart.state,'restricted');assert.equal(v.recent.state,'restricted')
  assert.equal(v.balance.state,'ready')
  v=ready(snapshot({capabilities:{...caps,balance:'restricted'}}))
  assert.equal(v.balance.state,'restricted');assert.equal(v.chart.state,'ready')
})
test('empty supplied history is distinct from unavailable and no monthly zero is invented',()=>{
  const v=ready(snapshot({payouts:[]}))
  assert.equal(v.recent.state,'empty');assert.equal(v.chart.state,'empty')
  assert.equal(ready(snapshot({payouts:[payouts[0]]}),3).chart.state,'empty')
})
test('loading, restriction and failed refresh suppress all data; refreshing preserves it',()=>{
  for(const state of [{state:'loading'},{state:'restricted',message:'secret'},{state:'unavailable',message:'secret',previous:snapshot()}]){
    const v=presentOverview(state)
    for(const key of ['balance','chart','recent'])assert.ok(!('value' in v[key]))
  }
  assert.equal(presentOverview({state:'refreshing',previous:snapshot()}).balance.state,'ready')
})
test('invalid timestamps, future requests, duplicate IDs and unsafe sums fail closed',()=>{
  for(const bad of [[{...payouts[0],createdAt:'bad'}],[{...payouts[0],createdAt:'2027-01-01T00:00:00Z'}],[payouts[0],payouts[0]]]){
    const v=ready(snapshot({payouts:bad}));assert.equal(v.chart.state,'unavailable');assert.equal(v.recent.state,'unavailable')
  }
  assert.equal(ready(snapshot({payouts:[{...payouts[0],grossAmount:Number.MAX_SAFE_INTEGER},{...payouts[1],grossAmount:1}]})).chart.state,'unavailable')
})

const {presentVigilance}=load('wallet/vigilance.ts')
const vigilance=(state)=>presentVigilance(state,presentOverview(state).balance)
const signalIds=v=>v.signals.map(s=>s.id)
test('vigilance derives ordered distinct authorized signals without leaking row details',()=>{
  const v=vigilance({state:'ready',data:snapshot()})
  assert.equal(v.state,'ready')
  assert.deepEqual(signalIds(v),['V04','V01','V02'])
  assert.deepEqual(v.signals.find(s=>s.id==='V02'),{id:'V02',level:'information',amount:250000})
  assert.doesNotMatch(JSON.stringify(v),/private|destination|note/)
})
test('vigilance treats zero as information, historical paid as no signal and missing as partial',()=>{
  const zero=adaptBalance({revenue_total:0,paid_out:0,locked:0,available:0})
  assert.deepEqual(signalIds(vigilance({state:'ready',data:snapshot({balance:zero,payouts:[]})})),['V03'])
  const clean=vigilance({state:'ready',data:snapshot({balance:adaptBalance({revenue_total:100,paid_out:0,locked:0,available:100}),payouts:[payouts[0]]})})
  assert.equal(clean.state,'ready');assert.deepEqual(clean.signals,[])
  const missing=vigilance({state:'ready',data:snapshot({capabilities:{...caps,balance:'unavailable',payoutHistory:'unavailable'}})})
  assert.equal(missing.state,'partial');assert.deepEqual(missing.signals,[])
})
test('vigilance prioritizes inconsistent balances and invalid histories without amounts',()=>{
  const data=snapshot({balance:adaptBalance({revenue_total:100,paid_out:20,locked:20,available:61}),payouts:[payouts[0],payouts[0]]})
  assert.deepEqual(vigilance({state:'ready',data}),{state:'partial',signals:[{id:'V07',level:'alert'},{id:'V06',level:'alert'}]})
})
test('vigilance permission and refresh lifecycle fail closed',()=>{
  assert.deepEqual(vigilance({state:'restricted',message:'private'}),{state:'restricted',signals:[{id:'V05',level:'attention'}]})
  assert.deepEqual(vigilance({state:'loading'}),{state:'loading',signals:[]})
  assert.deepEqual(vigilance({state:'unavailable',message:'private',previous:snapshot()}),{state:'unavailable',signals:[]})
  assert.deepEqual(vigilance({state:'refreshing',previous:snapshot()}),{state:'refreshing',signals:[]})
  const restricted=vigilance({state:'ready',data:snapshot({capabilities:{...caps,balance:'restricted',payoutHistory:'restricted'}})})
  assert.deepEqual(restricted,{state:'partial',signals:[{id:'V05',level:'attention'}]})
})

const {privacyValue,privacyHistoryState,privacyPreference}=load('wallet/privacy.ts')
test('privacy masks even zero and does not fabricate an unavailable value',()=>{
  for(const value of ['0 FCFA','1 250 000 FCFA','100 FCFA'])assert.equal(privacyValue(value),'••••••')
  assert.equal(privacyValue('—'),'—')
  for(const state of ['ready','refreshing','empty'])assert.equal(privacyHistoryState(state),'masked')
  for(const state of ['loading','unavailable','restricted','invalid'])assert.equal(privacyHistoryState(state),state)
})
test('privacy requires a verified same in-memory scope to restore explicit reveal',()=>{
  for(const value of [null,undefined,'true','invalid',false])assert.equal(privacyPreference(value,true),true)
  assert.equal(privacyPreference('false',true),false)
  assert.equal(privacyPreference('false',false),true)
})

const {resilienceState,canRetry}=load('wallet/resilience.ts')
test('offline and reconnect never project stale financial data before retry',()=>{
  const readyState={state:'ready',data:snapshot()}
  assert.equal(resilienceState(readyState,true,'online',false),readyState)
  assert.equal(resilienceState(readyState,true,'offline',false).state,'unavailable')
  assert.equal(resilienceState(readyState,true,'recovering',false).state,'unavailable')
  assert.deepEqual(resilienceState(readyState,true,'recovering',true),{state:'loading'})
  for(const connection of ['online','offline','recovering'])assert.equal(resilienceState(readyState,false,connection,true).state,'restricted')
  assert.equal(resilienceState({state:'restricted',message:'private'},true,'offline',false).state,'restricted')
})
test('retry is only authorized, online, unavailable and not pending',()=>{
  const unavailable={state:'unavailable',message:'Unavailable'}
  assert.equal(canRetry(unavailable,true,true,false),true)
  for(const args of [[unavailable,false,true,false],[unavailable,true,false,false],[unavailable,true,true,true],[{state:'ready'},true,true,false],[{state:'restricted'},true,true,false]])assert.equal(canRetry(...args),false)
})
