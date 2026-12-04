const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.join(__dirname,'..','lib','wallet')
const allowed = ['provider','adapter','validation','types','../payouts']
const cache = new Map()
function load(name) {
  assert.ok(allowed.includes(name),name)
  if(cache.has(name)) return cache.get(name)
  const module={exports:{}}
  const source=fs.readFileSync(path.join(root,name+'.ts'),'utf8')
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
  new Function('module','exports','require',code)(module,module.exports,dep=>load(dep==='../payouts'?dep:dep.replace(/^\.\//,'')))
  cache.set(name,module.exports)
  return module.exports
}
const {createPreviewWalletProvider,unavailableWalletProvider}=load('provider')
const now='2026-12-03T12:00:00Z'
const signal=()=>new AbortController().signal
const row={id:'test-payout',amount:100,method:'wave',phone_number:'0000001234',bank_details:null,status:'paid',admin_note:null,reviewed_at:null,paid_at:now,created_at:now}
const payload=()=>({balance:{revenue_total:1000,paid_out:100,locked:200,available:700},requests:[{...row}]})
const provider=(result)=>createPreviewWalletProvider(async()=>result,()=>now)

test('default provider never fabricates a balance',async()=>{
  assert.equal((await unavailableWalletProvider.load('scope',signal())).kind,'unavailable')
  assert.equal((await unavailableWalletProvider.load('',signal())).kind,'restricted')
})
test('valid injected response validated and adapted into explicit preview snapshot',async()=>{
  const input=payload()
  const p=createPreviewWalletProvider(async(identity,s)=>{assert.equal(identity,'scope');assert.equal(s.aborted,false);return {kind:'ok',payload:input}},()=>now)
  const result=await p.load('scope',signal())
  assert.equal(result.kind,'ready');assert.equal(result.data.source,'preview')
  assert.equal(result.data.balance.value.grossAvailable,700)
  assert.equal(result.data.balance.value.estimatedWithdrawalNet,644)
  assert.equal(result.data.payouts[0].maskedDestination,'•••• 1234')
  assert.equal('phone_number' in result.data.payouts[0],false)
  assert.deepEqual(result.data.transactions,[])
  assert.equal(result.data.fetchedAt,now)
  assert.deepEqual(input,payload())
})
test('only supported read capabilities available; withdrawal and other data not invented',async()=>{
  const result=await provider({kind:'ok',payload:payload()}).load('scope',signal())
  assert.deepEqual(result.data.capabilities,{balance:'available',payoutHistory:'available',transactionHistory:'unavailable',withdrawal:'restricted',salesHistory:'unavailable',financialCharts:'unavailable',savedAccounts:'unavailable',financialExports:'unavailable',officialReceipts:'unavailable'})
})
test('malformed, duplicate, missing or null data never creates zero or partial snapshot',async()=>{
  for(const input of [null,{}, {...payload(),balance:null},{...payload(),requests:[row,row]},{...payload(),requests:[{...row,amount:-1}]}]){
    const result=await provider({kind:'ok',payload:input}).load('scope',signal())
    assert.equal(result.kind,'unavailable');assert.equal('data' in result,false)
  }
})
test('genuine zero remains zero and absent history stays an empty array',async()=>{
  const result=await provider({kind:'ok',payload:{balance:{revenue_total:0,paid_out:0,locked:0,available:0},requests:[]}}).load('scope',signal())
  assert.equal(result.kind,'ready');assert.equal(result.data.balance.value.grossAvailable,0);assert.deepEqual(result.data.payouts,[])
})
test('unreconciled source values preserved without withdrawal estimate',async()=>{
  const input=payload();input.balance.available=699
  const result=await provider({kind:'ok',payload:input}).load('scope',signal())
  assert.equal(result.data.balance.value.grossAvailable,699)
  assert.equal(result.data.balance.value.reconciled,false)
  assert.equal(result.data.balance.value.estimatedWithdrawalNet,null)
})
test('authorization failure exposes no snapshot and empty scope never calls transport',async()=>{
  let calls=0
  const p=createPreviewWalletProvider(async()=>{calls++;return {kind:'restricted'}})
  assert.equal((await p.load(' ',signal())).kind,'restricted');assert.equal(calls,0)
  const result=await p.load('scope',signal())
  assert.equal(result.kind,'restricted');assert.equal('data' in result,false)
})
test('transport failure and exception are sanitized',async()=>{
  for(const p of [provider({kind:'unavailable'}),createPreviewWalletProvider(async()=>{throw Error('private-test-detail')})]){
    const result=await p.load('scope',signal())
    assert.equal(result.kind,'unavailable');assert.equal(JSON.stringify(result).includes('private-test-detail'),false)
  }
})
test('aborted before dispatch never invokes transport; late response ignored',async()=>{
  const c=new AbortController();c.abort()
  let calls=0
  const p=createPreviewWalletProvider(async()=>{calls++;return {kind:'ok',payload:payload()}})
  await assert.rejects(p.load('scope',c.signal),{name:'AbortError'});assert.equal(calls,0)
  const next=new AbortController()
  let resolve
  const late=createPreviewWalletProvider(()=>new Promise(r=>resolve=r))
  const promise=late.load('scope',next.signal)
  next.abort();resolve({kind:'ok',payload:payload()})
  await assert.rejects(promise,{name:'AbortError'})
})
test('invalid clock does not produce a snapshot',async()=>{
  const p=createPreviewWalletProvider(async()=>({kind:'ok',payload:payload()}),()=> 'not-a-date')
  assert.equal((await p.load('scope',signal())).kind,'unavailable')
})
