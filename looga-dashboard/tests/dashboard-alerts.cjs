const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=(name,deps={})=>{const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const e={};new Function('exports','require',js)(e,id=>{if(!(id in deps))throw Error(id);return deps[id]});return e}
const k=load('kpis'),u=load('upcoming',{'./kpis':k}),{dashboardAlerts}=load('alerts',{'./upcoming':u}),f=load('fixtures')
const snap=scenario=>f.createDemoProvider(scenario).load().snapshot
test('imminent scanner required and unassigned is urgent',()=>{const s=snap('imminent');assert.equal(dashboardAlerts(s)[0].id,'scanner:demo-event-1');assert.ok(!dashboardAlerts({...s,events:s.events.map(e=>({...e,requiresScanner:undefined}))}).some(a=>a.id.startsWith('scanner:')))})
test('low stock threshold excludes sold out and unknown stock',()=>{const s=snap('active');assert.ok(dashboardAlerts(s).some(a=>a.id==='stock:demo-event-2'));for(const remaining of [0,null,21])assert.ok(!dashboardAlerts({...s,events:s.events.map(e=>e.id==='demo-event-2'?{...e,remaining}:e)}).some(a=>a.id==='stock:demo-event-2'))})
test('low fill is limited to upcoming seven days with known capacity',()=>{const s=snap('imminent');assert.ok(dashboardAlerts({...s,sales:[]}).some(a=>a.id==='fill:demo-event-1'));assert.ok(!dashboardAlerts({...s,sales:[],events:s.events.map(e=>({...e,capacity:null}))}).some(a=>a.id.startsWith('fill:')))})
test('draft incomplete and rejected payout, priority ordering',()=>{const s=snap('draft');const a=dashboardAlerts({...s,payouts:[{id:'p',status:'rejected'}]});assert.deepEqual(a.map(x=>x.priority),['urgent','suggestion']);assert.equal(dashboardAlerts({...s,events:s.events.map(e=>({...e,draftComplete:true}))}).length,0)})
test('no alerts for new account or unknown data; pending payout not rejected',()=>{assert.deepEqual(dashboardAlerts(snap('new')),[]);assert.ok(!dashboardAlerts(snap('payout')).some(a=>a.target==='payout'))})
