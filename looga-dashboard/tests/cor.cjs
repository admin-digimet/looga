const test=require('node:test'),assert=require('node:assert/strict')
const {analysis,variation}=require('../lib/dashboard/period.ts')
const now=Date.parse('2026-03-10T14:00Z')
const row=(ago,total_price=1200)=>({purchased_at:new Date(now-ago*86400000).toISOString(),quantity:2,total_price})
const empty={entries:[],summary:{gross:0}}
for(const n of [7,30,90])test('COR01/03/04 '+n,()=>{
 const r=analysis([row(0),row(n-1,0),row(n),row(n*2-1),row(n*2)],null,n+'J',now)
 assert.deepEqual(r.current,{paid:2,tickets:4,gross:1200,net:null})
 assert.equal(r.previous.gross,2400)
 assert.equal(r.series.length,n)
})
test('COR04 année et tout',()=>{
 const rows=['2025-03-10T14:00Z','2025-03-10T14:01Z','2026-01-01T00:00Z'].map(purchased_at=>({...row(0),purchased_at}))
 assert.equal(analysis(rows,null,'Année',now).previous.tickets,2)
 assert.equal(analysis(rows,null,'Année',now).current.tickets,2)
 assert.equal(analysis(rows,null,'Tout',now).previous,null)
 assert.doesNotMatch(variation(25,0),/%/)
 assert.match(variation(20,10),/100/)
})
test('COR02 net nul confirmé, frais inconnus, ajustement et retenue',()=>{
 const run=ledger=>analysis([],ledger,'7J',now).current.net
 assert.equal(run(null),null)
 assert.equal(run(empty),0)
 const entry=net=>({date:row(1).purchased_at,net})
 assert.equal(run({...empty,entries:[entry(null)]}),null)
 assert.equal(run({...empty,entries:[entry(900),entry(-100),{...entry(-200),type:'Reversement'}]}),800)
 assert.equal(run({...empty,anomaly:true}),null)
})
test('COR01 date inconnue',()=>assert.throws(()=>analysis([{...row(1),purchased_at:null}],null,'7J',now)))
