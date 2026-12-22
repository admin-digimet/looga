// Synthetic, offline tests. Run from the repository root.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const ts=require('../../looga-dashboard/node_modules/typescript'), cache=new Map()
function load(file){
  file=path.resolve(file)
  if(cache.has(file))return cache.get(file).exports
  const m={exports:{}};cache.set(file,m)
  const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText
  new Function('module','exports','require',js)(m,m.exports,spec=>{
    if(!spec.startsWith('.'))return require(spec)
    const base=path.resolve(path.dirname(file),spec)
    return load(fs.existsSync(base+'.ts')?base+'.ts':path.join(base,'index.ts'))
  })
  return m.exports
}
const {emptyStudio,validateStudio,isStudioPath,studioPaths}=load('packages/event-studio/index.ts')
const id='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222'
const media=id+'/33333333-3333-4333-8333-333333333333.webp'
const times={start:'2027-02-10T22:00:00Z',end:'2027-02-12T04:00:00Z',zone:'Africa/Abidjan'}
const example=()=>({...emptyStudio(),coverPath:media,gallery:[{id:'g1',path:media,caption:'Scène'}],
  artists:[{id:'a1',name:'Artiste',role:'DJ',headliner:true,portraitPath:media}],
  activities:[{id:'p1',name:'Set',date:'2027-02-11',start:'23:00',end:'02:00',nextDay:true,artistIds:['a1']}],
  schedule:{kind:'multi',days:[{date:'2027-02-11',start:'20:00',end:'03:00',nextDay:true}]}})
test('empty and complete payload, path ownership and deduplication',()=>{
  assert.equal(validateStudio(emptyStudio(),id,times,false),null)
  assert.equal(validateStudio(example(),id,times,true),null)
  assert.deepEqual(studioPaths(example()),[media])
  assert(isStudioPath(media,id));assert(!isStudioPath(media,other))
  for(const p of ['../'+media,media.replace('.webp','.jpg'),other+'/'+media.split('/')[1], 'https://example.invalid/a'])assert(!isStudioPath(p,id))
})
test('rejects cross-event media, duplicate profiles and unknown associations',()=>{
  const a=example();a.coverPath=other+'/'+media.split('/')[1];assert(validateStudio(a,id,times,true))
  const b=example();b.artists.push({...b.artists[0]});assert(validateStudio(b,id,times,true))
  const c=example();c.activities[0].artistIds=['unknown'];assert(validateStudio(c,id,times,true))
})
test('rejects private or unrecognised fields and unsafe links',()=>{
  const a=example();a.schedule.verifiedAddress='Adresse secrète';assert(validateStudio(a,id,times,true))
  const b=example();b.artists[0].social='javascript:alert(1)';assert(validateStudio(b,id,times,true))
  const c=example();c.gallery[0].src='data:image/png;base64,AA';assert(validateStudio(c,id,times,true))
})
test('publication validates names, boundaries and midnight',()=>{
  const a=example();a.artists[0].name='';assert.equal(validateStudio(a,id,times,false),null);assert(validateStudio(a,id,times,true))
  const b=example();b.activities[0].date='2027-02-13';assert(validateStudio(b,id,times,true))
  const c=example();c.activities[0].nextDay=false;assert(validateStudio(c,id,times,true))
  const d=example();d.schedule.days[0].date='2027-02-09';assert(validateStudio(d,id,times,true))
  const e=example();e.schedule.end='21:00';assert(validateStudio(e,id,times,true))
  const f=example();f.schedule.days[0].date='2027-02-10';assert(validateStudio(f,id,times,true))
})

test('calendar uses the event timezone and handles midnight',()=>{
  const {calendarFile}=load('packages/event-ui/event-schedule.ts')
  const ics=calendarFile('Test',[{date:'2027-02-10',start:'22:00',end:'02:00',nextDay:true}], 'Salle','https://example.invalid','Europe/Paris')
  assert.match(ics,/DTSTART:20270210T210000Z/)
  assert.match(ics,/DTEND:20270211T010000Z/)
})
test('limits and malformed values fail closed',()=>{
  assert(validateStudio(null,id,times,true))
  const a=example();a.gallery=Array(11).fill(a.gallery[0]);assert(validateStudio(a,id,times,true))
  const b=example();b.activities[0].artistIds=null;assert(validateStudio(b,id,times,true))
  assert(validateStudio(example(),id,{...times,start:'invalid'},true))
})
