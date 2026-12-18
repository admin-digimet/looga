const test=require('node:test'),assert=require('node:assert/strict')
const {analysis}=require('../lib/dashboard/period.ts')
const {passwordChecks}=require('../lib/dashboard/personal.ts')
const {readFileSync}=require('node:fs')
const ts=require('typescript')
function load(path){
 const exports={}
 const {outputText}=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}})
 new Function('exports','require',outputText)(exports,k=>require('node:module').createRequire(require('node:path').resolve(path))(k+'.ts'))
 return exports
}
const {mobileSnapshot}=load('lib/wallet/mobile-destination.ts')
const {completion}=load('../packages/event-ui/org07.ts')
test('Default server range is seven days',()=>assert.match(readFileSync('app/(dashboard)/page.tsx','utf8'),/requested:'7J'/))
test('No sales, complete versus missing ledger',()=>{
 const now=Date.parse('2026-01-01T00:00Z')
 for(const range of ['7J','30J','90J','Année','Tout']){
 const a=analysis([],{entries:[],summary:{gross:0}},range,now)
 assert(a.series.length && a.series.every(v=>v.current.tickets===0&&v.current.net===0))
 assert.equal(analysis([],null,range,now).current.net,null)
 }
})
test('ACC01 does not depend on forbidden profiles.phone',()=>{
 const page=readFileSync('app/(dashboard)/account/page.tsx','utf8')
 assert.doesNotMatch(page,/select\([^)]*phone/)
 assert.match(page,/auth01_email_unverified/)
})
test('ACC01 password boundary',()=>{
 const compliant=n=>passwordChecks('A1!'+ 'a'.repeat(n-3)).every(Boolean)
 assert(!compliant(7));assert(compliant(8))
})
test('Mobile destination is captured independently of later contact edits',()=>{
 const contact={phone:'+2250000000000'}
 const a=mobileSnapshot(contact.phone)
 contact.phone='+2250000000001'
 assert(Object.isFrozen(a));assert.notEqual(a.phone,mobileSnapshot(contact.phone).phone)
 assert.equal(mobileSnapshot(null),null);assert.equal(mobileSnapshot({phone:contact.phone}),null)
})
for(const [score,extra] of [[0,{}],[60,{name:'Lab',kind:'solo',city:'Abidjan'}],[100,{name:'Lab',kind:'solo',city:'Abidjan',logo:'/brand',description:'Test'}]])
 test('ORG07 '+score+'%',()=>assert.equal(completion({name:'',description:'',...extra}).filter(r=>r[1]).length*20,score))
