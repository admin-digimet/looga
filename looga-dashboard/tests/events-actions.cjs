const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript')
const cache=new Map()
function load(name){if(cache.has(name))return cache.get(name).exports;const mod={exports:{}};cache.set(name,mod);new Function('module','exports','require',ts.transpileModule(fs.readFileSync('lib/events/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports,p=>load(p.replace(/^\.\//,'')));return mod.exports}
const {eventActions,confirmationText}=load('actions')
test('all lifecycle states have their contextual primary action',()=>{assert.deepEqual(Object.values(eventActions).map(a=>a.primary.label),['Reprendre','Gérer l’événement','Suivre les entrées','Consulter le bilan','Consulter le dossier','Vérifier les dates'])})
test('only draft deletion and upcoming cancellation are sensitive',()=>{assert.deepEqual(Object.entries(eventActions).flatMap(([state,group])=>group.secondary.filter(a=>a.sensitive).map(a=>[state,a.label])),[['draft','Supprimer le brouillon'],['upcoming','Annuler l’événement']])})
test('cancellation with reservations includes explicit warning',()=>{assert.match(confirmationText(eventActions.upcoming.secondary.at(-1),12),/12 places réservées.*remboursements/);assert.match(confirmationText(eventActions.draft.secondary.at(-1),0),/Aucune donnée réelle/)})
