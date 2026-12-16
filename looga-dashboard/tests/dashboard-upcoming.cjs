const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=(name,deps={})=>{const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const e={};new Function('exports','require',js)(e,id=>{if(!(id in deps))throw Error(id);return deps[id]});return e}
const k=load('kpis',{'../events/command-center/contracts':load('../events/command-center/contracts')}),u=load('upcoming',{'./kpis':k}),f=load('fixtures')
const snap=()=>f.createDemoProvider('active').load().snapshot
test('upcoming order, no historical, draft, cancelled or already started event',()=>{const s=snap();const e=s.events[0];const events=[...s.events].reverse().concat([{...e,id:'draft',status:'draft'},{...e,id:'cancel',status:'cancelled'},{...e,id:'live',startsAt:s.asOf}]);assert.deepEqual(u.upcomingEvents({...s,events}).map(x=>x.id),['demo-event-1','demo-event-2','demo-event-3'])})
test('focus uses all confirmed sales, net fee once, calendar day countdown',()=>{const s=snap();const a=u.upcomingEventSummary(s,u.upcomingEvents(s)[0]);assert.equal(a.days,17);assert.equal(a.net,1104000);assert.equal(a.reserved,240);assert.equal(a.fillRate,48)})
test('free tickets counted and unknown capacity does not erase reservations',()=>{const s=snap();const e=s.events[2];const a=u.upcomingEventSummary(s,{...e,capacity:null});assert.equal(a.reserved,35);assert.equal(a.net,0);assert.equal(a.fillRate,null)})
test('pending, future and returned tickets excluded',()=>{const s=snap(),e=s.events[0],sale=s.sales[0];const a=u.upcomingEventSummary({...s,sales:[{...sale,refundedQuantity:1,refundedXof:5000,refundedFeeXof:400},{...sale,id:'pending',status:'pending'},{...sale,id:'future',confirmedAt:'2026-12-03T00:00:00Z'}]},e);assert.equal(a.reserved,239);assert.equal(a.net,1099400)})
test('no upcoming event on new or draft account',()=>{for(const scenario of ['new','draft'])assert.equal(u.upcomingEvents(f.createDemoProvider(scenario).load().snapshot).length,0)})
