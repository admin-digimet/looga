const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const cache=new Map()
function load(name){if(cache.has(name))return cache.get(name).exports;const mod={exports:{}};cache.set(name,mod);new Function('module','exports','require',ts.transpileModule(fs.readFileSync('lib/events/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports,p=>load(p.replace(/^\.\//,'')));return mod.exports}
const {cardModel}=load('card-model'),{fixture}=load('fixtures')
const card=(id)=>{const d=fixture(id);return cardModel(d,d.events[0])}
test('calendar countdown is based on Abidjan reference date',()=>{assert.equal(card('S05').days,17);assert.equal(card('S08').days,1);const d=fixture('S05');d.events[0].startsAt='2026-12-02T23:00:00Z';assert.equal(cardModel(d,d.events[0]).days,0)})
test('availability is contextual and threshold inclusive',()=>{assert.equal(card('S06').availability,'near-full');assert.equal(card('S07').availability,'full');assert.equal(card('S09').availability,null);assert.equal(card('S02').availability,null);assert.equal(card('S05').availability,null)})
test('draft progress and media fallback',()=>{assert.equal(card('S02').progress,1);assert.equal(card('S02').visual,'none');assert.equal(card('S03').progress,4)})
test('live and historical cards use admissions without counting refusals',()=>{assert.equal(card('S09').state,'live');assert.equal(card('S09').metrics.entered,185);assert.equal(card('S09').metrics.agents,4);assert.equal(card('S10').state,'past');assert.equal(card('S10').metrics.entered,452);assert.equal(card('S11').state,'cancelled')})
test('free and category visuals',()=>{assert.equal(card('S12').free,true);assert.equal(card('S12').visual,'food');assert.equal(card('S06').visual,'club');assert.equal(card('S05').free,false)})
test('missing end after start is unknown, not silently passed',()=>{const d=fixture('S09');d.events[0].endsAt=null;const c=cardModel(d,d.events[0]);assert.equal(c.state,'unknown');assert.equal(c.days,null)})
