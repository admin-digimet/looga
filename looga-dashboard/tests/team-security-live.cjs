const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.resolve(__dirname, '..')
const ids = { own: '11111111-1111-4111-8111-111111111111', foreign: '22222222-2222-4222-8222-222222222222', inactive: '33333333-3333-4333-8333-333333333333', event: '44444444-4444-4444-8444-444444444444', otherEvent: '55555555-5555-4555-8555-555555555555' }
const req = body => ({nextUrl:{origin:'https://test.invalid',searchParams:new URLSearchParams()},headers:new Headers({'Origin':'https://test.invalid','Content-Type':'application/json','If-Match':'0','Idempotency-Key':require('crypto').randomUUID()}),json: async () => {if(body === undefined) throw Error('invalid JSON'); return body}})
const params = id => ({params: Promise.resolve({id})})
function fixture(opts = {}) {
  const db = {
    organizers: [{id:'org-a',user_id:'user-a',is_approved:true,is_suspended:false},{id:'org-b',user_id:'user-b'}],
    staff_accounts: [{id:ids.own,organizer_id:'org-a',is_active:true,user_id:'staff-a',name:'A'}, {id:ids.foreign,organizer_id:'org-b',is_active:true,user_id:'staff-b',name:'B'}, {id:ids.inactive,organizer_id:'org-a',is_active:false,user_id:'staff-c',name:'C'}],
    events:[{id:ids.event,organizer_id:'org-a',status:'published',start_at:'2099-12-01T00:00:00Z'},{id:ids.otherEvent,organizer_id:'org-b',status:'published',start_at:'2099-12-01T00:00:00Z'}],
    event_staff_assignments: [], ticket_scans:[], profiles:[{id:'user-a',role:'organizer',is_active:true},...['staff-a','staff-b','staff-c'].map(id=>({id,role:'staff',is_active:true}))]
  }
  const calls=[], deleted=[], created=[]
  let adminCalls=0
  for(const a of db.staff_accounts)a.authorization_version=0
  const client = role => ({rpc:async(name,args)=>{
    assert.equal(role,'user')
    if(name==='org06_change'){
      const {agent:staff_id,event:event_id}=args.items[0]
      if(args.operation==='create')db.event_staff_assignments.push({id:'link',revision:'0',staff_id,event_id})
      else db.event_staff_assignments=db.event_staff_assignments.filter(l=>l.event_id!==event_id||l.staff_id!==staff_id)
      return {data:{ok:true,count:1}}
    }
    if(name==='org06_board')return {data:{links:[]}}
    assert.equal(name,'set_staff_active')
    const a=db.staff_accounts.find(x=>x.id===args.p_staff)
    if(!a||a.organizer_id!=='org-a'||a.authorization_version!==args.p_version)return {error:{code:'40001'}}
    a.is_active=args.p_active
    a.authorization_version++
    return {data:{...a}}
  },auth:{
    getUser:async()=>({data:{user: opts.user===null?null:{id:opts.user||'user-a',user_metadata:{role:'organizer'}}}}),
    admin:{createUser:async args=>{created.push(args);if(opts.existing)return {error:{code:'email_exists',message:'secret'}};return {data:{user:{id:'new-user'}},error:null}},
      deleteUser:async id=>{deleted.push(id);return {error:opts.deleteError?{message:'secret'}:null}}}
  },from(table){
    let op='select', payload, filters=[], projection='',bounds=null
    const run=(mode)=>{
      calls.push({role,table,op,filters:[...filters],payload})
      if(opts.fail===table+':'+op)return {data:null,error:{message:'secret-technical-error'}}
      let rows=db[table].filter(row=>filters.every(([k,v])=>{
        if(k==='events.organizer_id')return db.events.find(e=>e.id===row.event_id)?.organizer_id===v
        if(k==='staff_accounts.organizer_id')return db.staff_accounts.find(s=>s.id===row.staff_id)?.organizer_id===v
        return row[k]===v
      }))
      if(op==='update')rows.forEach(r=>Object.assign(r,payload))
      if(op==='insert'||op==='upsert'){const row={id:'new-row',is_active:true,...payload};db[table].push(row);rows=[row]}
      if(op==='delete'){db[table]=db[table].filter(r=>!rows.includes(r))}
      if(opts.ambiguous&&table==='staff_accounts'&&op==='insert')throw Error('lost response')
      const result=rows.map(r=>({...r}))
      if(mode==='single'&&result.length!==1)return {data:null,error:{message:'no row'}}
      return {count:result.length,data:mode==='many'?(bounds?result.slice(...bounds):result):result[0]||null,error:null}
    }
    const q={
      range(a,b){bounds=[a,b+1];return q},select(v){projection=v;return q},eq(k,v){filters.push([k,v]);return q},order(){return q},
      update(v){op='update';payload=v;return q},insert(v){op='insert';payload=v;return q},
      upsert(v){op='upsert';payload=v;return q},delete(){op='delete';return q},
      single:async()=>run('single'),maybeSingle:async()=>run('maybe'),
      then(resolve,reject){return Promise.resolve().then(()=>run('many')).then(resolve,reject)}
    };return q
  }})
  const mod = file => {
    const m={exports:{}}, source=fs.readFileSync(path.join(root,file),'utf8')
    const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
    new Function('require','module','exports',js)(name=>{
      if(name==='@/lib/team-server')return mod('lib/team-server.ts')
      if(name==='@/lib/team/live-access')return mod('lib/team/live-access.ts')
      if(name.endsWith('/packages/event-time'))return mod('../packages/event-time/lifecycle.ts')
      if(name==='./conversion'||name==='./types')return mod('../packages/event-time/'+name.slice(2)+'.ts')
      if(name==='next/server')return {NextResponse:{json:(data,options={})=>({data,status:options.status||200,headers:options.headers})}}
      if(name==='@/lib/supabase/server')return {createClient:async()=>client('user'),createAdminClient:()=>{adminCalls++;return client('admin')}}
      assert.fail('unexpected import '+name)
    },m,m.exports)
    return m.exports
  }
  return {batch:mod('app/api/team/assignments/route.ts'),db,calls,deleted,created,adminCalls:()=>adminCalls,detail:mod('app/api/team/[id]/route.ts'),team:mod('app/api/team/route.ts'),assign:mod('app/api/events/[id]/assignments/route.ts')}
}
test('SEC01: unauthenticated and non-organizer cannot mutate',async()=>{
  for(const [user,status] of [[null,401],['not-organizer',403]]){
    const f=fixture({user})
    const r=await f.detail.PATCH(req({is_active:false}),params(ids.own))
    assert.equal(r.status,status);assert.equal(f.adminCalls(),0);assert.equal(f.db.staff_accounts[0].is_active,true)
  }
})
test('SEC01: session mutation contains owner, identity and previous state filters, foreign agent is unchanged',async()=>{
  const f=fixture()
  assert.equal((await f.detail.PATCH(req({is_active:false}),params(ids.foreign))).status,404)
  assert.equal(f.db.staff_accounts[1].is_active,true)
  assert.equal((await f.detail.PATCH(req({is_active:false}),params(ids.own))).status,200)
  assert.equal(f.db.staff_accounts[0].is_active,false)
  for(const call of f.calls.filter(c=>c.op==='update'))assert.deepEqual(call.filters,[['id',call.filters[0][1]],['organizer_id','org-a'],['user_id','staff-a'],['is_active',true]])
})
test('SEC10: invalid or extra status fields never reach admin',async()=>{
  for(const body of [undefined,null,[],{}, {is_active:'false'},{is_active:0},{is_active:false,organizer_id:'org-b'}]){
    const f=fixture()
    assert.equal((await f.detail.PATCH(req(body),params(ids.own))).status,422)
    assert.equal(f.adminCalls(),0)
  }
})
test('SEC02: foreign staff read denied even with permissive simulated RLS',async()=>{
  const f=fixture()
  assert.equal((await f.detail.GET(req({}),params(ids.foreign))).status,404)
  assert.equal(f.calls.some(c=>c.table==='ticket_scans'),false)
  assert.equal((await f.detail.GET(req({}),params(ids.own))).status,200)
})
test('statistics error is not zero; technical error is not disclosed',async()=>{
  const f=fixture({fail:'ticket_scans:select'})
  const r=await f.detail.GET(req({}),params(ids.own))
  assert.equal(r.status,503);assert.equal(r.data.total_scans,undefined);assert.doesNotMatch(JSON.stringify(r.data),/secret/)
})
test('assignments: foreign event denied for every verb; foreign or inactive staff denied for insert',async()=>{
  const f=fixture()
  for(const method of ['GET','POST','DELETE'])assert.equal((await f.assign[method](req({staff_id:ids.own}),params(ids.otherEvent))).status,404)
  assert.equal((await f.assign.POST(req({staff_id:ids.foreign}),params(ids.event))).status,404)
  assert.equal((await f.assign.POST(req({staff_id:ids.inactive}),params(ids.event))).status,409)
  assert.equal((await f.assign.DELETE(req({staff_id:ids.foreign}),params(ids.event))).status,404)
  assert.equal(f.calls.some(c=>['insert','delete'].includes(c.op)),false)
})
test('assignments: own staff can be assigned and removed; duplicate and missing rejected',async()=>{
  const f=fixture()
  assert.equal((await f.assign.POST(req({staff_id:ids.own}),params(ids.event))).status,201)
  assert.equal((await f.assign.POST(req({staff_id:ids.own}),params(ids.event))).status,409)
  f.db.event_staff_assignments.push({id:'foreign-existing',event_id:ids.event,staff_id:ids.foreign})
  assert.equal((await f.assign.GET(req({}),params(ids.event))).data.length,1)
  assert.equal((await f.assign.DELETE(req({staff_id:ids.own}),params(ids.event))).status,200)
  assert.equal((await f.assign.DELETE(req({staff_id:ids.own}),params(ids.event))).status,404)
})
test('ORG05: direct creation cannot provision, overwrite or remove an identity',async()=>{
 for(const opts of [{},{existing:true},{ambiguous:true}]){
  const f=fixture(opts)
  const r=await f.team.POST(req({name:'Test Agent',email:'test@example.invalid',password:'safe-test-password'}))
  assert.equal(r.status,410);assert.equal(f.adminCalls(),0);assert.equal(f.created.length,0);assert.deepEqual(f.deleted,[])
  assert.doesNotMatch(JSON.stringify(r.data),/safe-test|password|secret/)
 }
})
test('legacy page uses authenticated organizer scope and explicit data failure',()=>{
  const s=fs.readFileSync(path.join(root,'app/(dashboard)/team/[id]/page.tsx'),'utf8')
  assert.match(s,/detail\(await owner\(\),\s*id\)/)
  const shared=fs.readFileSync(path.join(root,'lib/team-server.ts'),'utf8')
  assert.match(shared,/auth\.getUser\(\)/)
  assert.match(shared,/\.eq\('organizer_id',\s*actor.org.id\)/)
  assert.match(shared,/\.eq\('events.organizer_id',\s*org\)/)
  assert.match(s,/role="alert"/)
})
const body={name:'Synthétique',email:'test@example.invalid',password:'safe-test-password'}
test('ORG04: session identity overrides metadata. All protected actions fail before admin',async()=>{
 for(const change of [d=>d.profiles.shift(),d=>d.profiles[0].role='staff',d=>d.profiles[0].role='admin',d=>d.profiles[0].is_active=false,d=>d.organizers[0].is_suspended=true,d=>d.organizers[0].is_approved=false,d=>d.organizers[0].user_id='foreign']){
  const f=fixture();change(f.db)
  for(const r of [await f.team.POST(req(body)),await f.detail.PATCH(req({is_active:true}),params(ids.inactive)),await f.assign.POST(req({staff_id:ids.own}),params(ids.event))]){
    assert.equal(r.status,403);assert.equal(r.headers['Cache-Control'],'private, no-store')
  }
  assert.equal(f.adminCalls(),0)
  assert.ok(f.calls.every(c=>c.op==='select'))
 }
 for(const fail of ['profiles:select','organizers:select','staff_accounts:select']){
   const f=fixture({fail})
   assert.equal((await f.team.GET(req())).status,503)
   assert.equal(f.adminCalls(),0)
 }
})
test('ORG05: legacy POST rejects role and identity injection before any privileged operation',async()=>{
 const f=fixture()
 for(const extra of [{role:'organizer'},{organizer_id:'org-b'},{user_id:'user-a'}])assert.equal((await f.team.POST(req({...body,...extra}))).status,410)
 assert.equal(f.adminCalls(),0)
})
test('ORG04: attribution by profile and event owner, independent pagination, historical assignments block activation',async()=>{
 const f=fixture()
 f.db.ticket_scans.push({id:'1',staff_id:'staff-a',event_id:ids.event,status:'valid'},{id:'2',staff_id:'staff-a',event_id:ids.otherEvent,status:'valid'},{id:'3',staff_id:ids.own,event_id:ids.event,status:'invalid'})
 assert.equal((await f.detail.GET(req(),params(ids.own))).data.total_scans,1)
 f.db.staff_accounts.push(...Array.from({length:1001},(_,i)=>({id:'x'+i,organizer_id:'org-a'})))
 assert.equal((await f.team.GET(req())).data.length,1003)
 f.db.event_staff_assignments.push({id:'link',event_id:ids.event,staff_id:ids.inactive})
 assert.equal((await f.detail.PATCH(req({is_active:true}),params(ids.inactive))).status,409)
 f.db.event_staff_assignments=[]
 assert.equal((await f.detail.PATCH(req({is_active:true}),params(ids.inactive))).status,200)
 assert.equal(f.adminCalls(),0)
 assert.equal((await f.detail.GET(req(),params('bad'))).status,422)
 for(const status of ['past','cancelled','unknown']){
  f.db.events[0].status=status
  assert.equal((await f.assign.POST(req({staff_id:ids.own}),params(ids.event))).status,409)
 }
})
test('ORG04: operational contract, default denial, revoked assignment and existing session',()=>{
 const m={exports:{}}
 new Function('module','exports',ts.transpileModule(fs.readFileSync(path.join(root,'lib/team/live-access.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(m,m.exports)
 const {permits}=m.exports
 const actor={uid:'staff-a',profile:{id:'staff-a',role:'staff',is_active:true},org:{id:'a',user_id:'owner',is_approved:true,is_suspended:false}}
 const scope={account:{id:'account',user_id:actor.uid,organizer_id:'a',is_active:true},event:{id:'event',state:'live',organizer_id:'a'},assignment:{event_id:'event',staff_id:'account'},ticketEventId:'event'}
 for(const op of ['event.read','ticket.read','ticket.validate','log.read','scan.login'])assert.equal(permits(actor,op,scope),true)
 for(const op of ['finance','participants.export','settings','statistics','invite','create','assign','history','unknown'])assert.equal(permits(actor,op,scope),false)
 for(const diff of [{assignment:undefined},{ticketEventId:'foreign'},{account:{...scope.account,is_active:false}},{event:{...scope.event,organizer_id:'other'}},...['past','cancelled','draft','unknown'].map(state=>({event:{...scope.event,state}}))])assert.equal(permits(actor,'ticket.validate',{...scope,...diff}),false)
 actor.org.is_suspended=true;assert.equal(permits(actor,'scan.login',scope),false)
})
test('ORG04: proxy denies staff with forged metadata on Team, events, controls, participant exports and statistics',async()=>{
 const m={exports:{}}
 let profile
 const db={auth:{getUser:async()=>({data:{user:{id:'auth',user_metadata:{role:'organizer'}}}})},from(table){
   assert.equal(table,'profiles')
   return {select(){return this},eq(k,v){assert.equal(k,'id');assert.equal(v,'auth');return this},maybeSingle(){return {data:profile}}}
 }}
 const src=fs.readFileSync(path.join(root,'proxy.ts'),'utf8')
 new Function('require','module','exports',ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(n=>{
   if(n==='@supabase/ssr')return {createServerClient:()=>db}
   if(n==='next/server')return {NextResponse:{json:Response.json,next:()=>({status:200})}}
   if(n.endsWith('preview-access'))return new Proxy({},{get:()=>()=>false})
   assert.fail(n)
 },m,m.exports)
 for(const pathname of ['/api/team','/api/team/'+ids.own,'/api/events','/api/events/'+ids.event,...['stats','participants','assignments','scans'].map(p=>'/api/events/'+ids.event+'/'+p)]){
   for(const candidate of [null,{role:'staff',is_active:true},{role:'staff',is_active:false},{role:'organizer',is_active:false},{role:'organizer',is_active:true}]){
     profile=candidate
     const r=await m.exports.proxy({method:'GET',nextUrl:{pathname},cookies:{getAll:()=>[]},headers:new Headers()})
     assert.equal(r.status,profile?.role==='organizer'&&profile.is_active?200:403)
     if(r.status===403)assert.equal(r.headers.get('cache-control'),'private, no-store')
   }
 }
})
test('ORG06: owner command, strict body, CSRF and stale deletion', async()=>{
 const f=fixture(),body={operation:'create',items:[{agent:ids.own,event:ids.event}]}
 const forged=req(body)
 forged.headers.set('origin','https://other.invalid')
 assert.equal((await f.batch.POST(forged)).status,403)
 assert.equal((await f.batch.POST(req({...body,organizer_id:'org-a'}))).status,422)
 assert.equal((await f.batch.POST(req({...body,operation:'remove'}))).status,422)
 assert.equal((await f.batch.POST(req(body))).status,200)
 const stale=req({staff_id:ids.own})
 stale.headers.set('if-match','old')
 assert.equal((await f.assign.DELETE(stale,params(ids.event))).status,409)
 assert.equal(f.db.event_staff_assignments.length,1)
})
