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
const {presentTransactions}=load('wallet/transactions.ts')
const {defaultJournalFilters,filterJournal,journalBounds,activeJournalFilters,journalPageNumbers}=load('wallet/transaction-filters.ts')
const fetchedAt='2026-12-03T12:00:00Z'
const raw=Array.from({length:36},(_,i)=>({id:'private-'+i,type:i%2?'payout':'ticket_sale',status:i%3?'completed':'pending',amount:(i%9+1)*25000,direction:i%2?'out':'in',occurredAt:new Date(Date.parse('2026-12-03T10:00:00Z')-i*86400000).toISOString(),label:'secret bank',eventId:'secret-event',source:'secret-source'}))
const view=presentTransactions({state:'ready',data:{capabilities:{transactionHistory:'available'},transactions:raw,fetchedAt}})
const run=(filters={},page=1,v=view)=>filterJournal(v,{...defaultJournalFilters(),...filters},fetchedAt,page)
test('search accents, case and exact formatted amounts',()=>{
  assert.equal(run({search:'EFFECTUE'}).matched,24)
  assert.equal(run({search:'  REVERSEMENT  '}).matched,18)
  assert.equal(run({search:'150000'}).matched,4)
  assert.equal(run({search:'150 000 FCFA'}).matched,4)
  assert.equal(run({search:'150\u202f000'}).matched,4)
  assert.equal(run({search:'150'}).matched,0)
  assert.equal(run({search:'entrée'}).matched,18)
})
test('only visible fields are searchable; no hidden IDs or metadata',()=>{
  for(const search of ['private-0','secret','secret-event','secret-source'])assert.equal(run({search}).matched,0)
})
test('combined filters and inclusive snapshot-relative bounds',()=>{
  const v=run({type:'payout',status:'completed',direction:'out',period:'7'})
  assert.equal(v.matched,2)
  assert.equal(run({type:'payout',direction:'in'}).matched,0)
  assert.equal(run({period:'7'}).matched,7)
  assert.equal(run({period:'30'}).matched,30)
  assert.equal(run({period:'month'}).matched,3)
  assert.equal(run({period:'custom',from:'2026-12-01',to:'2026-12-01'}).matched,1)
  assert.equal(run({period:'custom',from:'2026-12-02'}).matched,2)
  assert.equal(run({period:'custom',to:'2026-12-01'}).matched,34)
  assert.deepEqual(journalBounds({...defaultJournalFilters(),period:'7'},'2026-12-01T23:30:00-01:00'),{from:'2026-11-26',to:'2026-12-02'})
})
test('invalid dates and enums fail closed',()=>{
  for(const [from,to] of [['2026-12-02','2026-12-01'],['2026-02-30',''],['2026-12-04',''],['','2026-12-04'],['abc','']])assert.equal(run({period:'custom',from,to}).state,'invalid-period')
  for(const f of [{type:'__proto__'},{status:'unknown'},{sort:'unknown'},{size:0},{direction:'unknown'},{period:'unknown'},{search:'x'.repeat(161)}])assert.equal(run(f).state,'invalid-filters')
})
test('stable sorts, group only chronological, no mutation',()=>{
  const before=JSON.stringify(view)
  const high=run({sort:'high',size:50})
  assert.equal(high.chronological,false);assert.equal(high.days.length,0)
  assert.ok(high.rows.every((r,i)=>!i||high.rows[i-1].amount>=r.amount))
  const low=run({sort:'low',size:50})
  assert.ok(low.rows.every((r,i)=>!i||low.rows[i-1].amount<=r.amount))
  assert.equal(run({sort:'old'}).days[0].date,'2026-10-29')
  assert.equal(JSON.stringify(view),before)
})
test('pagination covers all rows exactly once, clamps invalid pages, counts and resets',()=>{
  const all=Array.from({length:4},(_,i)=>run({},i+1)).flatMap(p=>p.rows)
  assert.equal(new Set(all.map(r=>r.key)).size,36)
  assert.equal(all.length,36)
  assert.equal(run({},99).page,4);assert.equal(run({},99).last,36)
  assert.equal(run({},-1).page,1);assert.equal(run({},NaN).page,1)
  assert.equal(run({size:20},2).first,21)
  assert.equal(run({size:50},2).page,1)
  assert.equal(run({search:'xyz'}).first,0);assert.equal(run({search:'xyz'}).last,0)
  assert.deepEqual(journalPageNumbers(50,100),[1,49,50,51,100])
  assert.equal(activeJournalFilters(defaultJournalFilters()),0)
  assert.equal(activeJournalFilters({...defaultJournalFilters(),search:'test',type:'payout',period:'7',status:'completed',direction:'out'}),5)
})
test('no rows from restricted, unavailable, invalid, empty or loading states',()=>{
  for(const state of ['restricted','unavailable','invalid','empty','loading'])assert.deepEqual(run({},1,{state}).rows,[])
})
