const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=(name,deps={})=>{const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const e={};new Function('exports','require',js)(e,id=>{if(!(id in deps))throw Error(id);return deps[id]});return e}
const k=load('kpis',{'../events/command-center/contracts':load('../events/command-center/contracts')}),u=load('upcoming',{'./kpis':k}),a=load('alerts',{'./upcoming':u}),{contextualActions}=load('actions',{'./upcoming':u}),f=load('fixtures')
const snap=scenario=>f.createDemoProvider(scenario).load().snapshot
const kinds=(s,alerts=a.dashboardAlerts(s))=>contextualActions(s,alerts).map(x=>x.kind)
test('normal activity and positive net balance',()=>{const s=snap('active');assert.deepEqual(kinds(s),['sales','payout','team']);assert.deepEqual(kinds({...s,balance:null}),['sales','team'])})
test('preparation and urgent team action suppression',()=>{const s=snap('imminent');assert.deepEqual(kinds(s),['edit','tickets','sales']);assert.ok(!kinds(s).includes('team'))})
test('live event prioritized and explicit scanner opt-out',()=>{const s=snap('live');assert.deepEqual(kinds(s),['scan','team','sales']);assert.ok(!kinds({...s,events:s.events.map(e=>({...e,requiresScanner:false}))}).includes('scan'))})
test('past-only account shows statistics and available payout',()=>{const s=snap('active');const p={...s,events:s.events.filter(e=>e.status==='past'),sales:s.sales.filter(x=>s.events.find(e=>e.id===x.eventId)?.status==='past')};assert.deepEqual(kinds(p),['stats','payout','sales'])})
test('new and draft avoid permanent create and duplicate alert',()=>{assert.deepEqual(kinds(snap('new')),[]);assert.deepEqual(kinds(snap('draft')),[]);assert.deepEqual(kinds(snap('draft'),[]),['edit'])})
test('rejected payout suppressed and maximum three',()=>{const s=snap('active');const x={...s,payouts:[{id:'r',status:'rejected'}]};assert.deepEqual(kinds(x),['sales','team']);for(const scenario of ['new','draft','published','active','imminent','live','payout'])assert.ok(kinds(snap(scenario)).length<=3)})
