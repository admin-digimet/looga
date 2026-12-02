const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const load=name=>{const js=ts.transpileModule(fs.readFileSync(path.join(__dirname,'../lib/dashboard/'+name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;const e={};new Function('exports',js)(e);return e}
const {onboardingState}=load('onboarding'),{createDemoProvider}=load('fixtures')
const snap=s=>createDemoProvider(s).load().snapshot
test('new account starts at zero',()=>{const a=onboardingState(snap('new'));assert.equal(a.stage,'new');assert.equal(a.completed,0)})
test('draft progresses only with explicitly completed steps',()=>{const s=snap('draft');assert.equal(onboardingState(s).completed,1);const a=onboardingState({...s,events:s.events.map(e=>({...e,ticketsConfigured:true,draftComplete:true}))});assert.equal(a.completed,3);assert.equal(a.steps[3].done,false)})
test('first publication without sales activates full dashboard',()=>{assert.equal(onboardingState(snap('published')).stage,'full')})
test('historically published account never reverts when events disappear',()=>{const s=snap('active');assert.equal(onboardingState({...s,events:[],sales:[]}).stage,'full');assert.equal(onboardingState({...s,events:s.events.filter(e=>e.status==='past')}).stage,'full')})
test('published event is sufficient even if history flag stale',()=>{const s=snap('published');assert.equal(onboardingState({...s,organizer:{...s.organizer,hasPublishedBefore:false}}).stage,'full')})
