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
const {withdrawalEligibility,estimateWithdrawal,emptyDestination,validateDestination}=load('wallet/withdrawal.ts')
const {adaptBalance}=load('wallet/adapter.ts')
const snapshot=(amount=1250000)=>({source:'preview',capabilities:{balance:'available',withdrawal:'available'},balance:adaptBalance({revenue_total:amount,paid_out:0,locked:0,available:amount})})
const ready=data=>({state:'ready',data})
test('only ready reconciled XOF gross with explicit permissions and positive balance',()=>{
  assert.deepEqual(withdrawalEligibility(ready(snapshot())),{allowed:true,balance:1250000})
  assert.deepEqual(withdrawalEligibility(ready(snapshot(0))),{allowed:false,reason:'zero'})
  for(const state of ['loading','refreshing','restricted','unavailable'])assert.deepEqual(withdrawalEligibility({state,previous:snapshot()}),{allowed:false,reason:state})
  for(const key of ['balance','withdrawal'])for(const cap of ['restricted','unavailable',undefined])assert.equal(withdrawalEligibility(ready({...snapshot(),capabilities:{...snapshot().capabilities,[key]:cap}})).allowed,false)
  for(const patch of [{reconciled:false},{currency:'USD'},{basis:'net'},{grossAvailable:1},{grossReserved:1},{estimatedWithdrawalNet:0},{grossRevenue:-1}])assert.equal(withdrawalEligibility(ready({...snapshot(),balance:{state:'available',value:{...snapshot().balance.value,...patch}}})).allowed,false)
})
test('gross, fee, net and remaining derived once, including full withdrawal',()=>{
  assert.deepEqual(estimateWithdrawal('250000',1250000),{ok:true,gross:250000,fee:20000,net:230000,remaining:1000000})
  assert.deepEqual(estimateWithdrawal('1250000',1250000),{ok:true,gross:1250000,fee:100000,net:1150000,remaining:0})
  for(let n=1;n<100;n++){const e=estimateWithdrawal(String(n),100);assert.equal(e.ok,true);assert.equal(e.fee,Math.round(n*0.08));assert.equal(e.net,n-e.fee)}
})
test('reject invalid amounts and changing balance',()=>{
  for(const raw of ['','0','-0','-1','1.2','1e3','1 000','1,000','+1','abc',' 100','100\n','9007199254740992','90071992547409910'])assert.equal(estimateWithdrawal(raw,Number.MAX_SAFE_INTEGER).ok,false,raw)
  assert.deepEqual(estimateWithdrawal('250000',100000),{ok:false,reason:'exceeds'})
  assert.equal(estimateWithdrawal('1',0).ok,false)
  assert.equal(estimateWithdrawal('1',NaN).ok,false)
  const max=estimateWithdrawal(String(Number.MAX_SAFE_INTEGER),Number.MAX_SAFE_INTEGER)
  if(max.ok){assert.equal(max.remaining,0);assert.equal(max.net+max.fee,Number.MAX_SAFE_INTEGER)}
})
test('all mobile methods accept syntax only, project last four digits',()=>{
  for(const method of ['wave','orange_money','mtn_momo']){
    assert.deepEqual(validateDestination({...emptyDestination(method),phone:'+225 00 00 00 48 21'}),{ok:true,method,masked:'•••• 4821'})
    for(const phone of ['','1234','1234567890123456','abc','12x345','++12345','12\n345','  '])assert.equal(validateDestination({...emptyDestination(method),phone}).ok,false)
  }
})
test('bank fields required, limited and masked; method change clears previous fields',()=>{
  const d={...emptyDestination('bank_transfer'),holder:'Fictif',bank:'Banque test',account:'CI-DEMO-00005629'}
  assert.deepEqual(validateDestination(d),{ok:true,method:'bank_transfer',masked:'•••• 5629'})
  for(const patch of [{holder:''},{bank:' '},{account:'1234'},{account:'12345#'},{account:'x'.repeat(81)},{holder:'x'.repeat(121)},{bank:'a\nb'}])assert.equal(validateDestination({...d,...patch}).ok,false)
  assert.deepEqual(emptyDestination('wave'),{method:'wave',phone:'',holder:'',bank:'',account:''})
  assert.equal(validateDestination({...d,method:'unknown'}).ok,false)
})
