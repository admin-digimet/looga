const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const cache=new Map()
function load(name){if(cache.has(name))return cache.get(name).exports;const mod={exports:{}};cache.set(name,mod);new Function('module','exports','require',ts.transpileModule(fs.readFileSync('lib/events/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports,p=>load(p.replace(/^\.\//,'')));return mod.exports}
const {commandModel,spaces,initialSpace}=load('command-model'),{fixture}=load('fixtures')
const model=id=>{const d=fixture(id);return commandModel(d,d.events[0])}
test('six command center spaces are stable',()=>assert.deepEqual(spaces,['Vue d’ensemble','Billetterie','Participants','Entrées','Équipe','Statistiques']))
test('live command center opens admissions with real fixture metrics',()=>{assert.equal(initialSpace('live'),'Entrées');assert.equal(model('S09').items[0].value,'185')})
test('cancelled and past are read-only',()=>{assert.equal(model('S11').readOnly,true);assert.equal(model('S10').readOnly,true);assert.equal(model('S05').readOnly,false)})
test('draft and upcoming use preparation metrics',()=>{assert.equal(model('S02').items[0].value,'1 / 4');assert.equal(model('S05').items[0].label,'Revenus nets estimés')})
