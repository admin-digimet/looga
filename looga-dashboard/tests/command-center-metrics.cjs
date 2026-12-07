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

const {loadFusionData,fusionData,overviewItems,overviewAlerts,recentActivity,money:displayMoney}=load('command-center/fusion')
const {simulateScan}=load('entries-model')
const {changeAssignment}=load('team-model')
const {participantModel,emptyParticipantFilters}=load('participants-model')
const {statisticsModel}=load('statistics-model')
test('RC03 all sixteen scenarios: same canonical snapshot after projection; no cross-event activity or mutation',()=>{
 for(const id of [...commandScenarios.map(s=>s.id),'date-error']){
  const result=loadFusionData(id)
  if(id==='S15'){assert.equal(result.kind,'unavailable');continue}
  assert.equal(result.kind,'ready')
  const data=result.data,before=JSON.stringify(data)
  if(id==='S01'){assert.equal(data.events.length,0);assert.equal(commandSnapshot(result).kind,'empty');continue}
  for(const e of data.events){
   const projected=fusionData(data,e.id);assert.ok(projected,id)
   assert.deepEqual(projected.events.map(x=>x.id),[e.id])
   for(const key of ['ticketTypes','reservations','scans','assignments'])assert.ok(projected[key].every(x=>x.eventId===e.id),id+key)
   const original=commandSnapshot(result,e.id),scoped=snapshot(projected,e.id)
   assert.equal(original.kind,'ready');assert.equal(scoped.kind,'ready')
   assert.deepEqual(scoped.metrics,original.metrics,id)
   assert.equal(scoped.lifecycle,original.lifecycle,id)
   assert.equal(overviewItems(e,scoped.metrics).find(x=>x.label==='Places réservées').value,String(scoped.metrics.places))
   assert.equal(displayMoney(scoped.metrics.availableBalance),'Indisponible')
   const pm=participantModel(projected,e.id,emptyParticipantFilters,1),stats=statisticsModel(projected,e,'all')
   assert.equal(pm.places,scoped.metrics.places);assert.equal(pm.buyers,scoped.metrics.buyers)
   assert.equal(pm.entered,scoped.metrics.admissions.admitted)
   assert.equal(stats.totals.gross,scoped.metrics.gross);assert.equal(stats.totals.net,scoped.metrics.organizerNetEstimate)
   assert.equal(stats.totals.entered,scoped.metrics.admissions.admitted)
   const activity=recentActivity(projected,e.id)
   assert.ok(activity.length<=5);assert.ok(activity.every(a=>Date.parse(a.at)<=Date.parse(projected.asOf)))
   assert.ok(activity.every((a,i)=>i===0||Date.parse(activity[i-1].at)>=Date.parse(a.at)))
  }
  assert.equal(JSON.stringify(data),before,id)
 }
})
test('RC03 alerts and missing values: draft, full, near-full, cancelled and invalid dates',()=>{
 for(const [id,expected] of [['S02','Configuration incomplète.'],['S06','Disponibilités limitées.'],['S07','Événement complet.'],['S10','Événement terminé : consultation uniquement.'],['S11','Montants historiques avant remboursements ; aucun solde à verser déduit.'],['date-error','Dates à vérifier. Aucune action de gestion disponible.']]){
  const s=commandSnapshot(loadFusionData(id));assert.equal(s.kind,'ready')
  assert.ok(overviewAlerts(s.event,s.metrics,s.lifecycle).includes(expected),id)
 }
 const draft=commandSnapshot(loadFusionData('S02'));assert.equal(draft.metrics.capacity,null);assert.equal(draft.metrics.fillPercent,null)
 const free=commandSnapshot(loadFusionData('S12'));assert.equal(free.metrics.places,35);assert.equal(free.metrics.gross,0);assert.equal(free.metrics.buyerFeeEstimate,0);assert.equal(free.metrics.organizerNetEstimate,0)
})
test('RC03 multiplace simulation propagates to all canonical and E14 views, then reset',()=>{
 const source=loadFusionData('S13').data,e=source.events[0],d=fusionData(source,e.id)
 const before=metric(d,e.id);assert.equal(before.places,5);assert.equal(before.admissions.admitted,3)
 const completed=simulateScan(d,e,'multi-r0','agent-0',2)
 assert.equal(completed.scan.result,'valid')
 const next=fusionData(completed.data,e.id),after=metric(next,e.id)
 assert.equal(after.admissions.admitted,5);assert.equal(after.admissions.notAdmitted,0);assert.equal(after.gross,before.gross)
 assert.equal(participantModel(next,e.id,emptyParticipantFilters,1).rows[0].entry,'complete')
 assert.equal(statisticsModel(next,e,'all').totals.entered,5)
 const duplicate=simulateScan(next,e,'multi-r0','agent-0',1)
 assert.equal(duplicate.scan.result,'duplicate');assert.equal(metric(duplicate.data,e.id).admissions.admitted,5)
 assert.deepEqual(metric({...next,scans:d.scans},e.id),before)
 assert.equal(metric(source,e.id).admissions.admitted,3)
})
test('RC03 team history survives local removal without changing financial or admission totals',()=>{
 const source=loadFusionData('S09').data,e=source.events[0],d=fusionData(source,e.id),before=metric(d,e.id)
 const assigned=changeAssignment(d,e,'reserve-1','assign');assert.equal(assigned.ok,true)
 const removed=changeAssignment(assigned.data,e,'reserve-1','remove');assert.equal(removed.ok,true)
 assert.ok(removed.data.assignments.some(a=>a.agentId==='reserve-1'&&a.removedAt===d.asOf))
 assert.deepEqual(metric(removed.data,e.id),before)
 assert.equal(d.assignments.some(a=>a.agentId==='reserve-1'),false)
})
