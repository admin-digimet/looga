const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'../lib/events'),cache=new Map()
function load(name){
 const file=path.resolve(root,name+'.ts')
 if(cache.has(file))return cache.get(file).exports
 const mod={exports:{}};cache.set(file,mod)
 const source=fs.readFileSync(file,'utf8')
 new Function('module','exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports,spec=>{assert.ok(spec.startsWith('.'));return load(path.relative(root,path.resolve(path.dirname(file),spec)))})
 return mod.exports
}
const {commandSnapshot,estimateReservationMoney}=load('command-center/selectors')
const {commandScenarios,loadCommandScenario,listCommandScenarios}=load('command-center/fixtures')
const {fixture}=load('fixtures')
const {eventMetrics}=load('metrics')
const ready=(id,eventId)=>{const s=loadCommandScenario(id,eventId);assert.equal(s.kind,'ready');return s.metrics}
const snapshot=(d,id)=>commandSnapshot({kind:'ready',data:d},id)
const metric=(d,id)=>{const s=snapshot(d,id);assert.equal(s.kind,'ready',s.message);return s.metrics}
test('all 15 fresh scenarios, explicit empty and unavailable',()=>{
 assert.equal(commandScenarios.length,15);assert.equal(listCommandScenarios().length,15)
 assert.equal(loadCommandScenario('S01').kind,'empty');assert.equal(loadCommandScenario('S15').kind,'unavailable')
 assert.equal(loadCommandScenario('S05','missing').metrics,null)
 assert.deepEqual(listCommandScenarios(),listCommandScenarios())
})
for(const {id} of commandScenarios.filter(s=>!['S01','S15'].includes(s.id)))test(id+' shared accounting reconciles for every event',()=>{
 const d=fixture(id);const before=JSON.stringify(d)
 for(const e of d.events){
  const m=metric(d,e.id),legacy=eventMetrics(d,e.id)
  assert.equal(m.places,legacy.reserved);assert.equal(m.buyers,legacy.buyers)
  assert.equal(m.gross,legacy.gross);assert.equal(m.organizerCommissionEstimate,legacy.fee);assert.equal(m.organizerNetEstimate,legacy.net)
  assert.equal(m.admissions.admitted,legacy.entered)
  assert.equal(m.admissions.admitted+m.admissions.notAdmitted,m.places)
  assert.equal(m.paidPlaces+m.freePlaces,m.places)
  assert.equal(m.gross+m.buyerFeeEstimate,m.buyerTotalEstimate)
  assert.equal(m.gross-m.organizerCommissionEstimate,m.organizerNetEstimate)
  for(const k of ['gross','buyerFeeEstimate','buyerTotalEstimate','organizerCommissionEstimate','organizerNetEstimate','places','reservations'])assert.equal(m.categories.reduce((a,c)=>a+c[k],0),m[k])
  assert.equal(m.categories.reduce((a,c)=>a+c.admitted,0),m.admissions.admitted)
  assert.equal(m.availableBalance,null);assert.equal(m.refundedAmount,null);assert.equal(m.settlementAmount,null)
  assert.equal(m.processorFeesBorneBy,'looga')
 }
 assert.equal(JSON.stringify(d),before)
})
test('separate buyer fee and organizer fee: no double deduction',()=>{
 const m=ready('S05','babi')
 assert.deepEqual([m.gross,m.buyerFeeEstimate,m.buyerTotalEstimate,m.organizerCommissionEstimate,m.organizerNetEstimate],[1200000,24000,1224000,96000,1104000])
 assert.deepEqual(estimateReservationMoney({unitPrice:3333,quantity:5}),{gross:16665,buyerFeeEstimate:335,buyerTotalEstimate:17000,organizerCommissionEstimate:1335,organizerNetEstimate:15330})
})
test('free, zero sales, full and unconfigured capacity',()=>{
 const free=ready('S12'),empty=ready('S04'),draft=ready('S02'),full=ready('S07')
 assert.deepEqual([free.freePlaces,free.gross,free.buyerFeeEstimate,free.organizerNetEstimate],[35,0,0,0])
 assert.equal(empty.places,0);assert.equal(empty.averagePaidPrice,null);assert.equal(empty.admissions.ratePercent,null)
 assert.equal(draft.capacity,null);assert.equal(draft.remaining,null);assert.equal(draft.fillPercent,null)
 assert.equal(full.remaining,0);assert.equal(full.fillPercent,100)
 const d=fixture('S04');d.ticketTypes=[];assert.equal(metric(d).capacity,null)
})
test('multiple places, partial admission, duplicate and refusals',()=>{
 const m=ready('S13')
 assert.deepEqual([m.buyers,m.reservations,m.places,m.admissions.admitted,m.admissions.notAdmitted,m.admissions.ratePercent,m.admissions.duplicates],[1,1,5,3,2,60,1])
 const live=ready('S09');assert.deepEqual([live.places,live.admissions.admitted,live.admissions.refused],[240,185,8])
})
test('unique buyers not reservation count; pending and future excluded',()=>{
 const d=fixture('S13'),r=d.reservations[0]
 d.reservations.push({...r,id:'second',quantity:1},{...r,id:'pending',status:'pending'},{...r,id:'future',confirmedAt:'2027-01-01T00:00:00Z'})
 const m=metric(d);assert.deepEqual([m.buyers,m.reservations,m.places],[1,2,6])
})
test('scan duplicate identifiers deduplicated, refusals ignored, overcount capped and flagged',()=>{
 const d=fixture('S13'),s=d.scans[0]
 d.scans.push({...s},{...s,id:'excess',at:'2026-12-02T19:45:00Z',admittedQuantity:99},{...s,id:'invalid-ref',reservationId:'missing'},{...s,id:'future',at:'2027-01-01T00:00:00Z'},{...s,id:'refused',result:'invalid',admittedQuantity:10})
 const m=metric(d)
 assert.equal(m.admissions.admitted,5);assert.equal(m.admissions.ratePercent,100);assert.equal(m.admissions.inconsistentValidScans,2);assert.equal(m.admissions.refused,2)
})
test('contradictory scan identifiers, invalid dates, unknown categories and duplicate reservations fail closed',()=>{
 for(const change of [d=>d.scans.push({...d.scans[0],admittedQuantity:1}),d=>d.scans[0].at='bad',d=>d.reservations[0].ticketTypeId='missing',d=>d.reservations.push({...d.reservations[0]}),d=>d.reservations[0].quantity=-1,d=>d.reservations[0].unitPrice=NaN,d=>d.asOf='bad']){
  const d=fixture('S13');change(d);const s=snapshot(d);assert.equal(s.kind,'unavailable');assert.equal(s.metrics,null)
 }
})
test('missing or contradictory published dates unknown; explicit cancelled remains historical',()=>{
 const d=fixture('S05');d.events[0].endsAt=null;assert.equal(snapshot(d).lifecycle,'unknown')
 d.events[0].endsAt='2026-11-01T00:00:00Z';assert.equal(snapshot(d).lifecycle,'unknown')
 assert.equal(loadCommandScenario('S11').lifecycle,'cancelled');assert.equal(ready('S11').refundedAmount,null)
})
test('confirmed price historical, not current category price; safe integer bounds',()=>{
 const d=fixture('S13');d.ticketTypes[0].price=10000;assert.equal(metric(d).gross,16665)
 assert.throws(()=>estimateReservationMoney({unitPrice:Number.MAX_SAFE_INTEGER,quantity:2}))
})
