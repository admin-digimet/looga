// Isolated GoTrue with fresh migrations, no real identities, no hosted endpoints.
const {Client}=require('pg'),{randomUUID:id}=require('crypto'),assert=require('node:assert/strict')
const path=require('path'),fs=require('fs')
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
const dir=process.env.LOCAL_AUTH_LAB
assert(dir&&fs.existsSync(dir+'/lab-only')&&path.isAbsolute(dir))
const c=new Client({user:'postgres',database:'postgres',host:dir+'/sock'})
const one=async(q,p=[])=>Object.values((await c.query(q,p)).rows[0])[0]
const checks=[]
let gateway
const baseURL='http://127.0.0.1:59887'
async function startGateway(){
 const {spawn}=require('node:child_process')
 const probe=()=>fetch(baseURL,{signal:AbortSignal.timeout(500)}).catch(()=>null)
 assert.equal(await probe(),null)
 assert(process.env.RF_EPHEMERAL_KEY?.length===64)
 const log=fs.openSync(dir+'/gateway.log','w',0o600)
 gateway=spawn(process.env.POSTGREST_BIN,[],{stdio:['ignore',log,log],env:{
  PGRST_DB_URI:'postgresql://authenticator@localhost/postgres?host='+encodeURIComponent(dir+'/sock'),
  PGRST_SERVER_HOST:'127.0.0.1',PGRST_SERVER_PORT:'59887',PGRST_DB_ANON_ROLE:'anon',
  PGRST_DB_SCHEMAS:'public',PGRST_JWT_SECRET:process.env.RF_EPHEMERAL_KEY,PGRST_JWT_AUD:'authenticated'}})
 for(let i=0;i<60;i++){
  if(gateway.exitCode!==null)throw Error('gateway stopped')
  if((await probe())?.ok)return
  await new Promise(r=>setTimeout(r,150))
 }
 throw Error('gateway timeout')
}
async function rest(path,t,body){
 return fetch(baseURL+path,{method:body?'POST':'GET',redirect:'error',
  headers:{...(t?{Authorization:'Bearer '+t.access_token}:{}),'Content-Type':'application/json'},
  body:body?JSON.stringify(body):undefined})
}
const check=(name,v)=>{assert(v,name);checks.push(name)}
async function endpoint(route,body,token,expected=200){
 const res=await fetch('http://127.0.0.1:59888/'+route,{method:body?'POST':'GET',redirect:'error',
 headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)})
 if(res.status!==expected)throw Error(route.split('?')[0]+' '+res.status)
 return expected===204?null:res.json()
}
const rel='../../../packages/event-time/edge-preview/'
async function setup(){
 assert(await one("select to_regclass('public.staff_accounts') is null"))
 assert(await one('select count(*)::int from auth.users')===0)
 const base=read(rel+'release/rehearsal-baseline.sql').replace('CREATE SCHEMA auth;','').replace(/^CREATE (TABLE|FUNCTION) auth\..*$/gm,'')
 await c.query(base)
 await c.query('alter table auth.sessions enable row level security;grant usage on schema auth to postgres;grant select on auth.sessions to postgres')
 await c.query("set looga.df07_release_approved='yes'")
 for(const f of ['release/migration-candidate','temporal-release/cv10-phase1-reservation','temporal-release/cv10-phase2-admission'])await c.query(read(rel+f+'.sql'))
 await c.query(read('../../../looga-dashboard/docs/location/02-atomic-location-write.sql'))
 await c.query(`create role authenticator login noinherit;
 grant anon,authenticated,service_role to authenticator;
 grant anon,authenticated,service_role,authenticator to postgres with admin option;
 alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role`)
 const root=new Client({host:dir+'/sock',database:'postgres',user:'lab_root'})
 await root.connect()
 try{await root.query("alter role postgres nosuperuser createrole bypassrls")}finally{await root.end()}
 check('hosted constraints',await one("select rolcreaterole and rolbypassrls and not rolsuper and not has_schema_privilege('auth','USAGE WITH GRANT OPTION') from pg_roles where rolname=current_user"))
 await c.query("set looga.org04_candidate='isolated-rehearsal';begin")
 for(const f of ['01-access','02-commerce','03-privileges','04-owners'])await c.query(read('../candidate/'+f+'.sql').replace(/^begin;$/m,'').replace(/^commit;$/m,''))
 await c.query('commit')
 check('no residual SET or INHERIT',await one(`select count(*)=14 and bool_and(not pg_has_role(current_user,oid,'SET') and not pg_has_role(current_user,oid,'USAGE') and not has_schema_privilege(oid,'auth','usage')) from pg_roles where rolname like 'org04%owner' or rolname like 'looga%'`))
}
async function run(){
 await c.connect()
 await setup()
 await startGateway()
 const cred=()=>({email:id()+'@example.invalid',password:id()+'dX7!'})
 const account=cred(),other=cred()
 const sign=async body=>endpoint('token?grant_type=password',body)
 const register=async body=>(await endpoint('signup',body)).user.id
 const user=await register(account),foreign=await register(other)
 await c.query("update public.profiles set role='staff' where id in ($1,$2)",[user,foreign])
 const orgB=id()
 await c.query("insert into organizers(id,user_id,name,is_approved) values($1,$2,'Other fixture',true)",[orgB,foreign])
 const org=await one("select id from organizers where name='Synthetic organizer' limit 1"),staff=id(),event=id()
 await c.query("insert into events(id,organizer_id,title,category,start_at,end_at,location_name,status) values($1,$2,'Fixture','concerts',now()-interval '1 hour',now()+interval '6 hours','Lab','published')",[event,org])
 await c.query("insert into staff_accounts(id,user_id,organizer_id,name) values($1,$2,$3,'Lab')",[staff,user,org])
 const assign=()=>c.query('insert into event_staff_assignments(event_id,staff_id) values($1,$2)',[event,staff])
 await assign()
 const claims=t=>JSON.parse(Buffer.from(t.access_token.split('.')[1],'base64url'))
 async function bind(t,target=event){
  const verified=await endpoint('user',null,t.access_token)
  const jwt=claims(t)
  assert.equal(verified.id,jwt.sub);assert.equal(jwt.role,'authenticated')
  const res=await rest('/rpc/issue_scan_binding',t,{p_staff:staff,p_event:target})
  if(res.status===403)return null
  if(!res.ok)throw Error('gateway binding '+res.status+' '+(await res.json()).code)
  return res.json()
 }
 let t=await sign(account)
 const sid=claims(t).session_id
 check('login and session',await one('select exists(select from auth.sessions where id=$1 and user_id=$2)',[sid,user]))
 const unrelated=id()
 await c.query("insert into events(id,organizer_id,title,category,start_at,end_at,location_name,status) values($1,$2,'Other','concerts',now()-interval '1 hour',now()+interval '5 hours','Lab','published')",[unrelated,orgB])
 check('another organization event refused',await bind(t,unrelated)===null)
 const category=await rest('/events?status=eq.published&category=eq.concerts&select=id')
 check('anonymous filtered catalog',category.ok&&(await category.json()).some(row=>row.id===event))
 const customer=cred();await register(customer)
 const buyer=await sign(customer)
 const kind=id()
 await c.query("insert into ticket_types(id,event_id,name,price,stock_total,stock_remaining) values($1,$2,'Lab',0,3,3)",[kind,event])
 const request={p_event_id:event,p_ticket_type_id:kind,p_quantity:1}
 const old=await rest('/rpc/create_free_ticket',buyer,request)
 check('legacy RPC via gateway',old.ok)
 const issue=intent=>rest('/rpc/free_once',buyer,{...request,p_intent:intent})
 const key=id(),current=await issue(key)
 check('free_once via gateway',current.ok)
 const first=await current.json(),again=await (await issue(key)).json(),second=await (await issue(id())).json()
 check('free retry and separate purchases',first.out_ticket_id===again.out_ticket_id&&first.out_ticket_id!==second.out_ticket_id&&!!second.out_ticket_id&&await one('select stock_remaining from ticket_types where id=$1',[kind])===0)
 const owned=await rest('/tickets?select=id,status&event_id=eq.'+event,buyer)
 check('ticket history with user token',owned.ok&&(await owned.json()).length===3)
 const outsider=await rest('/tickets?select=id&event_id=eq.'+event,await sign(other))
 check('other user no ticket history',outsider.ok&&(await outsider.json()).length===0)
 check('caller denied without verified role',[401,403,404].includes((await rest('/rpc/settle_once',buyer,{
  p_digest:'f'.repeat(64),p_reference:'test',p_ticket:id(),p_reservation:id(),p_buyer:user,p_event:event,
  p_amount:1020,p_currency:'XOF',p_result:'success'})).status))
 const initial=await bind(t)
 check('interactive binding',!!initial)
 check('private auth bridge not exposed',(await rest('/rpc/session_id',t,{recent:true})).status===404)
 check('Auth RLS active',await one("select relrowsecurity from pg_class where oid='auth.sessions'::regclass"))
 check('interactive freshness',await one("select created_at<=clock_timestamp() and created_at>clock_timestamp()-interval '5 minutes' from auth.sessions where id=$1",[sid]))
 check('15 minute absolute limit',await one("select until_at=created_at+interval '15 minutes' from auth.sessions s join org04.bindings b on s.id=b.sid where s.id=$1",[sid]))
 check('unrelated account refused',await bind(await sign(other))===null)
 const renew=async token=>rest('/rpc/renew_scan_binding',token,{p_staff:staff,p_event:event,p_binding:initial.binding,p_version:initial.version})
 check('too early renewal refused',(await renew(t)).status===403)
 await new Promise(resolve=>setTimeout(resolve,1100))
 const fresh=await endpoint('token?grant_type=refresh_token',{refresh_token:t.refresh_token})
 check('refresh no extension',claims(fresh).session_id===sid&&(await bind(fresh)).until===initial.until)
 await c.query("update org04.bindings set until_at=now()+interval '3 minutes' where sid=$1",[sid])
 check('original JWT cannot extend itself',(await renew(t)).status===403)
 const renewed=await renew(fresh)
 check('refreshed JWT extends active lease',renewed.ok&&Date.parse((await renewed.json()).until)>Date.now()+10*60000)
 check('old JWT denied after renewal',await bind(t)===null)
 check('renewal cannot replay',(await renew(fresh)).status===403)
 await c.query('delete from event_staff_assignments where staff_id=$1',[staff])
 check('no renewal after removal',(await renew(fresh)).status===403)
 check('removed assignment',await bind(fresh)===null)
 await assign()
 check('old JWT after reassign',await bind(fresh)===null)
 t=await sign(account);check('new login after reassign',!!await bind(t))
 await c.query('update staff_accounts set is_active=false where id=$1',[staff])
 check('disabled agent',await bind(t)===null)
 await c.query('update staff_accounts set is_active=true where id=$1',[staff])
 t=await sign(account);check('new session after activation',!!await bind(t))
 await c.query("update org04.bindings set until_at=now()-interval '1 second' where sid=$1",[claims(t).session_id])
 check('elapsed binding refused',await bind(t)===null)
 t=await sign(account);check('fresh login after expiry',!!await bind(t))
 await endpoint('logout?scope=local',{},t.access_token,204)
 check('logout removed auth session',await one('select not exists(select from auth.sessions where id=$1)',[claims(t).session_id]))
 check('revoked JWT cannot rebind through gateway',(await rest('/rpc/issue_scan_binding',t,{p_staff:staff,p_event:event})).status===403)
 const revoked=await fetch('http://127.0.0.1:59888/user',{headers:{Authorization:'Bearer '+t.access_token}})
 check('revoked token rejected',[401,403].includes(revoked.status))
 t=await sign(account)
 const fixtureAdmin=new Client({host:dir+'/sock',database:'postgres',user:'lab_root'})
 await fixtureAdmin.connect()
 try{await fixtureAdmin.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[claims(t).session_id])}finally{await fixtureAdmin.end()}
 const r=await fetch('http://127.0.0.1:59888/token?grant_type=refresh_token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({refresh_token:t.refresh_token})})
 check('expired session refresh denied',[400,401,403].includes(r.status))
 console.log(JSON.stringify({checks,passed:checks.length},null,2))
}
run().catch(e=>{console.error(checks.length,e.message,e.where,e.stack.split('\n')[1]);process.exitCode=1}).finally(()=>{gateway?.kill();return c.end()})
