const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=name=>{const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const e={};new Function('exports',js)(e);return e}
const {activityFeed,activityAge}=load('activity'),{createDemoProvider}=load('fixtures')
const snap=()=>createDemoProvider('active').load().snapshot
test('descending chronology, five latest available, all categories represented',()=>{const s=snap(),a=activityFeed(s);assert.ok(a.length>5);assert.equal(a.slice(0,5).length,5);for(let i=1;i<a.length;i++)assert.ok(Date.parse(a[i-1].occurredAt)>=Date.parse(a[i].occurredAt));for(const c of ['sales','events','finance','team'])assert.ok(activityFeed(s,c).every(x=>x.category===c)&&activityFeed(s,c).length>0)})
test('filter before limit and no mutation',()=>{const s=snap(),before=JSON.stringify(s.activities);assert.ok(activityFeed(s,'sales').length>=2);assert.equal(JSON.stringify(s.activities),before)})
test('future invalid and duplicate activities excluded',()=>{const s=snap(),a=s.activities[0];const f=activityFeed({...s,activities:[a,a,{...a,id:'future',occurredAt:'2027-01-01T00:00:00Z'},{...a,id:'bad',occurredAt:'bad'}]});assert.equal(f.length,1)})
test('empty scenario and relative dates',()=>{const s=createDemoProvider('new').load().snapshot;assert.deepEqual(activityFeed(s),[]);assert.equal(activityAge('2026-12-02T11:55:00Z',s.asOf),'Il y a 5 min');assert.equal(activityAge(s.asOf,s.asOf),'À l’instant');assert.equal(activityAge('bad',s.asOf),'Date indisponible')})
