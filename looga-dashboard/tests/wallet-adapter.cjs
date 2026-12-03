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

const { adaptBalance, adaptPayout, maskDestination } = load('adapter')
const { commissionFor, netAfterCommission } = load('../payouts')
const balance = (patch={}) => ({revenue_total:1500000,paid_out:300000,locked:200000,available:1000000,...patch})
test('gross source amounts preserved and fee deducted once only',()=>{
  const input=Object.freeze(balance())
  const result=adaptBalance(input)
  assert.deepEqual(result,{state:'available',value:{currency:'XOF',basis:'gross',grossRevenue:1500000,grossWithdrawn:300000,grossReserved:200000,grossAvailable:1000000,estimatedWithdrawalFee:80000,estimatedWithdrawalNet:920000,reconciled:true}})
  assert.equal(input.available,1000000)
})
test('unavailable is not zero and real zero stays zero',()=>{
  for(const input of [null,{},undefined,balance({available:null}),balance({available:0.5})]) assert.equal(adaptBalance(input).state,'unavailable')
  const result=adaptBalance({revenue_total:0,paid_out:0,locked:0,available:0})
  assert.equal(result.value.reconciled,true);assert.equal(result.value.grossAvailable,0);assert.equal(result.value.estimatedWithdrawalNet,0)
})
test('inconsistent balance is preserved, flagged, and no estimate generated',()=>{
  for(const input of [balance({available:999999}),balance({paid_out:1500001,available:0}),balance({locked:1500001,available:0})]){
    const result=adaptBalance(input)
    assert.equal(result.value.grossAvailable,input.available)
    assert.equal(result.value.grossWithdrawn,input.paid_out)
    assert.equal(result.value.grossReserved,input.locked)
    assert.equal(result.value.reconciled,false)
    assert.equal(result.value.estimatedWithdrawalFee,null)
    assert.equal(result.value.estimatedWithdrawalNet,null)
  }
})
test('commission and net match existing payout functions for ordinary XOF amounts',()=>{
  for(const amount of [1,6,7,12,13,25,99,1000,7720,1000000]){
    const result=adaptPayout(row({amount}))
    assert.equal(result.estimatedCommission,commissionFor(amount))
    assert.equal(result.estimatedNet,netAfterCommission(amount))
    assert.equal(result.grossAmount,amount)
  }
})
test('extreme precision values never yield incorrect estimates',()=>{
  for(const amount of [Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER-12]){
    const result=adaptPayout(row({amount}))
    const exact=Number((BigInt(amount)*8n+50n)/100n)
    assert.equal(result.grossAmount,amount)
    if(result.estimatedCommission===null) assert.equal(result.estimatedNet,null)
    else {assert.equal(result.estimatedCommission,exact);assert.equal(result.estimatedNet,amount-exact)}
  }
})
test('masking never exposes full phone or account or holder',()=>{
  assert.equal(maskDestination(row()),'•••• 1234')
  assert.equal(maskDestination(row({method:'bank_transfer',bank_details:{holder:'PRIVATE',account:'CI 123456789'}})),'•••• 6789')
  for(const phone_number of [null,'1234','abc12345','+ 12']) assert.equal(maskDestination(row({phone_number})),null)
  assert.equal(maskDestination(row({method:'bank_transfer',bank_details:null})),null)
  const view=adaptPayout(row())
  assert.equal('phone_number' in view,false);assert.equal('bank_details' in view,false)
})
test('all historical statuses remain original, estimates explicitly named',()=>{
  for(const status of ['pending','approved','paid','rejected']){
    const result=adaptPayout(row({status}))
    assert.equal(result.status,status);assert.equal(result.estimatedNet,920)
  }
  assert.equal(adaptPayout(row({status:'unknown'})),null)
  assert.equal(adaptPayout(null),null)
})
