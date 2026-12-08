const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const root = path.resolve(__dirname, '..')
const ids = { own: '11111111-1111-4111-8111-111111111111', foreign: '22222222-2222-4222-8222-222222222222', inactive: '33333333-3333-4333-8333-333333333333', event: '44444444-4444-4444-8444-444444444444', otherEvent: '55555555-5555-4555-8555-555555555555' }
const req = body => ({json: async () => {if(body === undefined) throw Error('invalid JSON'); return body}})
const params = id => ({params: Promise.resolve({id})})
function fixture(opts = {}) {
  const db = {
    organizers: [{id:'org-a',user_id:'user-a'},{id:'org-b',user_id:'user-b'}],
    staff_accounts: [{id:ids.own,organizer_id:'org-a',is_active:true,user_id:'staff-a',name:'A'}, {id:ids.foreign,organizer_id:'org-b',is_active:true,user_id:'staff-b',name:'B'}, {id:ids.inactive,organizer_id:'org-a',is_active:false,user_id:'staff-c',name:'C'}],
    events:[{id:ids.event,organizer_id:'org-a',status:'published'},{id:ids.otherEvent,organizer_id:'org-b',status:'published'}],
    event_staff_assignments: [], ticket_scans:[], profiles:[]
  }
  const calls=[], deleted=[], created=[]
  let adminCalls=0
  const client = role => ({auth:{
    getUser:async()=>({data:{user: opts.user===null?null:{id:opts.user||'user-a'}}}),
    admin:{createUser:async args=>{created.push(args);return {data:{user:{id:'new-user'}},error:null}},
      deleteUser:async id=>{deleted.push(id);return {error:opts.deleteError?{message:'secret'}:null}}}
  },from(table){
    let op='select', payload, filters=[], projection=''
    const run=(mode)=>{
      calls.push({role,table,op,filters:[...filters],payload})
      if(opts.fail===table+':'+op)return {data:null,error:{message:'secret-technical-error'}}
      let rows=db[table].filter(row=>filters.every(([k,v])=>{
        if(k==='staff_accounts.organizer_id')return db.staff_accounts.find(s=>s.id===row.staff_id)?.organizer_id===v
        return row[k]===v
      }))
      if(op==='update')rows.forEach(r=>Object.assign(r,payload))
      if(op==='insert'||op==='upsert'){const row={id:'new-row',...payload};db[table].push(row);rows=[row]}
      if(op==='delete'){db[table]=db[table].filter(r=>!rows.includes(r))}
      const result=rows.map(r=>({...r}))
      if(mode==='single'&&result.length!==1)return {data:null,error:{message:'no row'}}
      return {data:mode==='many'?result:result[0]||null,error:null}
    }
    const q={
      select(v){projection=v;return q},eq(k,v){filters.push([k,v]);return q},order(){return q},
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
      if(name==='next/server')return {NextResponse:{json:(data,options={})=>({data,status:options.status||200})}}
      if(name==='@/lib/supabase/server')return {createClient:async()=>client('user'),createAdminClient:()=>{adminCalls++;return client('admin')}}
      assert.fail('unexpected import '+name)
    },m,m.exports)
    return m.exports
  }
  return {db,calls,deleted,created,adminCalls:()=>adminCalls,detail:mod('app/api/team/[id]/route.ts'),team:mod('app/api/team/route.ts'),assign:mod('app/api/events/[id]/assignments/route.ts')}
}
test('SEC01: unauthenticated and non-organizer cannot mutate',async()=>{
  for(const [user,status] of [[null,401],['not-organizer',403]]){
    const f=fixture({user})
    const r=await f.detail.PATCH(req({is_active:false}),params(ids.own))
    assert.equal(r.status,status);assert.equal(f.adminCalls(),0);assert.equal(f.db.staff_accounts[0].is_active,true)
  }
})
test('SEC01: admin mutation contains both filters, foreign agent is unchanged',async()=>{
  const f=fixture()
  assert.equal((await f.detail.PATCH(req({is_active:false}),params(ids.foreign))).status,404)
  assert.equal(f.db.staff_accounts[1].is_active,true)
  assert.equal((await f.detail.PATCH(req({is_active:false}),params(ids.own))).status,200)
  assert.equal(f.db.staff_accounts[0].is_active,false)
  for(const call of f.calls.filter(c=>c.op==='update'))assert.deepEqual(call.filters,[['id',call.filters[0][1]],['organizer_id','org-a']])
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
test('SEC04: account validation and compensation after profile or staff failure',async()=>{
  for(const fail of ['profiles:upsert','staff_accounts:insert']){
    const f=fixture({fail})
    const r=await f.team.POST(req({name:'Test Agent',email:'test@example.invalid',password:'safe-test-password'}))
    assert.equal(r.status,500);assert.deepEqual(f.deleted,['new-user']);assert.doesNotMatch(JSON.stringify(r.data),/secret/)
  }
  const f=fixture()
  assert.equal((await f.team.POST(req({name:' ',email:'x',password:'123'}))).status,422)
  assert.equal(f.adminCalls(),0);assert.equal(f.created.length,0)
})
test('legacy page uses authenticated organizer scope and explicit data failure',()=>{
  const s=fs.readFileSync(path.join(root,'app/(dashboard)/team/[id]/page.tsx'),'utf8')
  assert.match(s,/auth\.getUser\(\)/);assert.match(s,/\.eq\('organizer_id', organizer\.id\)/)
  assert.match(s,/if \(scansError \|\| assignmentsError\)/)
})
