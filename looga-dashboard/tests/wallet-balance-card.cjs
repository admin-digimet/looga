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
const {presentBalanceCard}=load('wallet/balance-card.ts')
const {adaptBalance}=load('wallet/adapter.ts')
const {formatXof}=load('wallet/formatters.ts')
function snapshot(amount=1250000, overrides={}) {
  return {source:'preview',balance:adaptBalance({revenue_total:amount,paid_out:0,locked:0,available:amount}),payouts:[],transactions:[],capabilities:{balance:'available'},fetchedAt:'2026-12-03T12:00:00Z',...overrides}
}
const ready=data=>({state:'ready',data})
const assertHidden=v=>assert.deepEqual([v.gross,v.fee,v.net],['—','—','—'])
test('gross and net come from the existing adapter, without double deduction',()=>{
  const v=presentBalanceCard(ready(snapshot()))
  assert.deepEqual([v.gross,v.fee,v.net],[formatXof(1250000),formatXof(100000),formatXof(1150000)])
  assert.equal(v.state,'ready')
})
test('zero is a valid amount and distinct from unavailable',()=>{
  const v=presentBalanceCard(ready(snapshot(0)))
  assert.deepEqual([v.gross,v.fee,v.net],Array(3).fill(formatXof(0)))
  assertHidden(presentBalanceCard({state:'unavailable',message:'private'}))
})
test('refresh retains validated previous data, not failed-refresh data',()=>{
  const data=snapshot(2000)
  const v=presentBalanceCard({state:'refreshing',previous:data})
  assert.equal(v.gross,formatXof(2000))
  assert.equal(v.net,formatXof(1840))
  assert.match(v.message,/Actualisation/)
  assertHidden(presentBalanceCard({state:'unavailable',message:'internal secret',previous:data}))
})
test('loading and restricted states hide every amount and raw message',()=>{
  assertHidden(presentBalanceCard({state:'loading'}))
  const v=presentBalanceCard({state:'restricted',message:'internal secret'})
  assertHidden(v)
  assert.doesNotMatch(v.message,/secret/)
  assertHidden(presentBalanceCard(ready(snapshot(123,{capabilities:{balance:'restricted'}}))))
  assertHidden(presentBalanceCard(ready(snapshot(123,{capabilities:{balance:'unavailable'}}))))
})
test('inconsistent source preserves gross but hides all estimates',()=>{
  const balance=adaptBalance({revenue_total:2500,paid_out:1000,locked:500,available:1200})
  const v=presentBalanceCard(ready(snapshot(0,{balance})))
  assert.equal(v.state,'inconsistent')
  assert.equal(v.gross,formatXof(1200))
  assert.deepEqual([v.fee,v.net],['—','—'])
})
test('unavailable and invalid estimates are never replaced with zero',()=>{
  const data=snapshot(1000)
  for(const change of [{estimatedWithdrawalFee:null},{estimatedWithdrawalNet:1},{estimatedWithdrawalFee:-1},{estimatedWithdrawalNet:NaN}]){
    const v=presentBalanceCard(ready({...data,balance:{state:'available',value:{...data.balance.value,...change}}}))
    assert.equal(v.gross,formatXof(1000))
    assert.deepEqual([v.fee,v.net],['—','—'])
  }
  assertHidden(presentBalanceCard(ready(snapshot(0,{balance:{state:'unavailable',message:'secret'}}))))
})
test('large exact values and invalid gross are safely formatted',()=>{
  const data=snapshot(Number.MAX_SAFE_INTEGER)
  assert.equal(presentBalanceCard(ready(data)).gross,formatXof(Number.MAX_SAFE_INTEGER))
  assertHidden(presentBalanceCard(ready({...data,balance:{state:'available',value:{...data.balance.value,grossAvailable:-1}}})))
})
