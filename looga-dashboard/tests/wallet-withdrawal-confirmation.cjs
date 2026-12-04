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
const {prepareReview,createConfirmationLock,simulateConfirmation}=load('wallet/withdrawal-confirmation.ts')
const {emptyDestination,estimateWithdrawal}=load('wallet/withdrawal.ts')
const draft={...emptyDestination(),phone:'0000004821'}
const review=()=>prepareReview('250000',1250000,draft)
test('review is immutable, exact R23.12 estimate and masked destination only',()=>{
  assert.deepEqual(review(),{gross:250000,fee:20000,net:230000,remaining:1000000,balance:1250000,method:'wave',masked:'•••• 4821'})
  assert.equal(Object.isFrozen(review()),true)
  for(const n of [1,6,7,250000,1250000]){
    const result=prepareReview(String(n),1250000,draft),e=estimateWithdrawal(String(n),1250000)
    assert.deepEqual([result.gross,result.fee,result.net,result.remaining],[e.gross,e.fee,e.net,e.remaining])
  }
  const bank=prepareReview('1',10,{...emptyDestination('bank_transfer'),holder:'SECRET',bank:'SECRET',account:'CI-DEMO-00005629'})
  assert.equal(bank.masked,'•••• 5629');assert.doesNotMatch(JSON.stringify(bank),/SECRET|CI-DEMO/)
})
test('invalid amount or destination cannot prepare review',()=>{
  for(const amount of ['','0','-1','1e3','1.5','1250001'])assert.equal(prepareReview(amount,1250000,draft),null)
  assert.equal(prepareReview('250000',100000,draft),null)
  assert.equal(prepareReview('1',10,emptyDestination()),null)
})
test('consent and valid review required; duplicate lock persists after settlement until reset',()=>{
  const lock=createConfirmationLock()
  assert.equal(lock.begin(false,review()),null)
  assert.equal(lock.begin(true,null),null)
  const token=lock.begin(true,review())
  assert.equal(typeof token,'symbol')
  assert.equal(lock.begin(true,review()),null)
  assert.equal(lock.finish(Symbol()),false)
  assert.equal(lock.finish(token),true)
  assert.equal(lock.finish(token),false)
  assert.equal(lock.begin(true,review()),null)
  lock.cancel();assert.equal(typeof lock.begin(true,review()),'symbol')
})
test('cancel invalidates late response, including after a new attempt',()=>{
  const lock=createConfirmationLock(),first=lock.begin(true,review())
  lock.cancel()
  const second=lock.begin(true,review())
  assert.notEqual(first,second)
  assert.equal(lock.finish(first),false)
  assert.equal(lock.begin(true,review()),null)
  assert.equal(lock.finish(second),true)
  lock.cancel()
  assert.equal(lock.finish(second),false)
})
test('default simulator has no payload and only a local outcome',async()=>{
  assert.equal(simulateConfirmation.length,0)
  assert.equal(await simulateConfirmation(),'success')
})
