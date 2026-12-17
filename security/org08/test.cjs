// Disposable local socket only. No network or hosted account.
const {Client}=require('pg'),fs=require('node:fs'),assert=require('node:assert/strict'),{randomUUID:id}=require('node:crypto')
assert.match(process.env.PGHOST,/^\/dev\/shm\/o8pg-[A-Za-z0-9]+$/)
const client=()=>new Client({host:process.env.PGHOST,user:'postgres',database:'postgres',port:5432})
const c=client(),sql=async(s,...args)=>(await c.query(s,args)).rows
const owner=id(),other=id(),staff=id(),org=id(),event=id(),agent=id(),admin=id(),sid=id(),type=id()
async function run(){
await c.connect()
await sql('begin')
await sql(`
create role anon;create role authenticated;create role service_role;
create schema auth;create schema org04;create schema org05;create schema org07;create publication supabase_realtime;
create function auth.uid() returns uuid language sql as $$ select current_setting('lab.actor')::uuid $$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('aal',current_setting('lab.aal'))$$;
create table auth.sessions(id uuid,user_id uuid,aal text);
create function org04.session_id(boolean) returns uuid language plpgsql as $$begin if not exists(select from auth.sessions where user_id=auth.uid()) then raise insufficient_privilege;end if;return '${sid}';end$$;
create table auth.users(id uuid,encrypted_password text,email text,email_confirmed_at timestamptz,phone text,phone_confirmed_at timestamptz);
create table profiles(id uuid,role text,is_active bool);
create table organizers(id uuid,user_id uuid,name text,is_suspended boolean default false,is_approved boolean default true);
create table staff_accounts(id uuid,organizer_id uuid,user_id uuid,is_active bool);
create table events(id uuid,organizer_id uuid,status text,title text,start_at timestamptz,end_at timestamptz,description text,location_name text,location_address text);
create table ticket_types(id uuid,event_id uuid,stock_total int,stock_remaining int,name text,is_active bool);
create table tickets(id uuid,event_id uuid,status text,quantity int,total_price int,purchased_at timestamptz,ticket_type_id uuid,reservation_id uuid,user_id uuid,payment_ref text);
create table payments(ticket_id uuid,user_id uuid,status text,confirmed_at timestamptz,transaction_ref text,genius_reference text,amount int);
create table org04.exceptions(ticket uuid);
create table event_staff_assignments(id uuid,staff_id uuid,event_id uuid,valid_from timestamptz,valid_until timestamptz);
create table org05.invitations(id uuid,organizer_id uuid,status text,version int,delivery text,staff_id uuid,expires_at timestamptz);
create table org07.requests(ref uuid,org uuid,applicant uuid,state text,revision int);
insert into profiles values('${owner}','organizer',true),('${other}','organizer',true),('${staff}','staff',true),('${admin}','super_admin',true);
insert into organizers(id,user_id,name) values('${org}','${owner}','Démo'),(gen_random_uuid(),'${other}','Autre');
insert into staff_accounts values('${agent}','${org}','${staff}',true);
insert into auth.sessions select '${sid}',id,'aal2' from profiles;
set lab.actor='${owner}';set lab.aal='aal1';`)
for(const file of fs.readdirSync('.').filter(s=>/^0[1-4].*sql$/.test(s)).sort())await sql(fs.readFileSync(file,'utf8'))
await sql("create schema cron;create table cron.job(jobname text,active bool);insert into cron.job values('org08-due',true)")
await sql(fs.readFileSync('05-schedule.sql','utf8').split('-- Capability')[1].slice(fs.readFileSync('05-schedule.sql','utf8').split('-- Capability')[1].indexOf('create function')))
let passed=0
const check=(b,k)=>{assert.ok(b,k);console.log('OK',++passed,k)}
const rpc=async(op='list',x={},name='inbox')=>(await sql('select public.org08_'+name+'($1,$2) data',op,x))[0].data
async function denied(f){await sql('savepoint probe');await assert.rejects(f,e=>['42501','40001'].includes(e.code));await sql('rollback to probe')}
const act=u=>sql("select set_config('lab.actor',$1,true)",u)
const kinds=async()=>new Set((await sql('select kind from org08.notifications')).map(x=>x.kind))
check((await sql('select public.org08_ready() ok'))[0].ok,'installation probe with simulated cron metadata')
await sql('set constraints all immediate')
await sql(`insert into events values('${event}','${org}','published','Test',now()+interval '10 days',now()+interval '12 days',null,null,null)`)
check((await rpc()).unread===1,'publication')
const n=(await rpc()).items[0].cursor_id
await act(other);check((await rpc()).items.length===0,'isolation');await denied(()=>rpc('read',{id:n}))
await act(owner);await rpc('archive',{id:n});check(!(await rpc()).unread,'archive')
await rpc('restore',{id:n});await rpc('unread',{id:n});check((await rpc()).unread===1,'restore')
await rpc('all');check(!(await rpc()).unread,'all')
await rpc('preferences',{key:'frequency',value:'group',revision:0})
await denied(()=>rpc('preferences',{key:'frequency',value:'off',revision:0}))
await sql(`insert into ticket_types values('${type}','${event}',4,0,'VIP',true);
insert into tickets values(gen_random_uuid(),'${event}','valid',4,0,now(),'${type}',null,null,null);
insert into tickets values(gen_random_uuid(),'${event}','valid',1,800,now(),'${type}',null,null,null);
update org08.outbox set due=now() where kind='digest';select org08.tick();`)
for(const t of ['fill50','fill75','fill90','fill100','soldout','digest'])check((await kinds()).has(t),t)
check(!(await kinds()).has('first')&&!(await kinds()).has('order'),'no unconfirmed payment or duplicate')
await sql(`update events set start_at=start_at+interval '1 day';update org08.outbox set due=now() where kind='tomorrow';select org08.tick()`)
check((await kinds()).has('no_agent'),'preparation')
await sql(`insert into event_staff_assignments values(gen_random_uuid(),'${agent}','${event}',now()+interval '2 days',now()+interval '3 days');
insert into org05.invitations values(gen_random_uuid(),'${org}','accepted',1,'sent','${agent}',now());
insert into org07.requests values(gen_random_uuid(),'${org}','${owner}','verified',1);
insert into org04.exceptions select id from tickets limit 1;
insert into auth.users(id) values('${owner}');update auth.users set phone='synthetic',phone_confirmed_at=now();`)
for(const t of ['assignment_insert','mission_insert','accepted','welcome','verify_verified','anomaly','phone'])check((await kinds()).has(t),t)
await act(staff);check((await rpc()).items.every(x=>x.category==='team'),'agent isolation')
await sql('update staff_accounts set is_active=false');await denied(()=>rpc())
await act(admin);await denied(()=>rpc('list',{},'campaign'));await sql("set lab.aal='aal2'")
const campaign={id:id(),title:'Lab',body:'Test',audience:'selected',targets:[org],important:true,destination:'message',topic:'info',revision:1}
await rpc('create',campaign,'campaign');await rpc('send',{...campaign,confirm:'PUBLIER'},'campaign')
await denied(()=>rpc('send',{...campaign,confirm:'PUBLIER'},'campaign'))
check((await rpc('list',{},'campaign')).campaigns[0].recipients===1,'MFA, selected, unique')
await rpc('withdraw',{...campaign,revision:3},'campaign')
await act(owner);check(!(await rpc()).items.some(i=>i.kind==='info'),'withdrawal')
await sql(`update events set status='cancelled';select org08.emit('lab'||i,'lab','events','Demo','Lab','events','${org}') from generate_series(1,25) i`)
const page=await rpc();check(page.items.length===20&&(await rpc('list',{before:page.items.at(-1).cursor_id})).items.every(x=>!page.items.some(i=>i.cursor_id===x.cursor_id)),'pagination')
check(!(await sql("select * from org08.outbox where kind in ('week','today','end')")).length,'cancellation')
await sql("update org08.notifications set expires=now() where kind='lab';delete from org08.notifications where id in (select notice from org08.expired())")
check((await sql('select * from tickets')).length===2&&(await sql('select * from org08.audit')).length>0,'synthetic retention')
check(!(await sql("select * from org08.outbox where err is not null")).length,'no worker errors')

await rpc('preferences',{key:'frequency',value:'instant',revision:1})
const next=id(),order=id(),ticket=id(),person=id()
await sql(`insert into events values('${next}','${org}','published','Lab',now()+interval '10 days',now()+interval '11 days');
insert into tickets values('${ticket}','${next}','valid',1,1000,now(),null,'${order}','${person}','test-only');
insert into payments values('${ticket}','${person}','success',now(),'${order}','test-only',1020);
select org08.sales('${ticket}');`)
check((await kinds()).has('first')&&(await sql("select from org08.notifications where kind='order'")).length===1,'synthetic paid match and idempotence')
await rpc('preferences',{key:'sales',value:false,revision:2})
await sql(`insert into tickets values(gen_random_uuid(),'${next}','valid',1,0,now(),null,null,null,null)`)
check((await sql("select from org08.notifications where kind='order'")).length===1,'optional off')
await rpc('preferences',{key:'looga',value:false,revision:3})
await sql("update org07.requests set state='withdrawn',revision=revision+1")
check((await kinds()).has('verify_withdrawn'),'mandatory despite preference')
await sql(`insert into org05.invitations values(gen_random_uuid(),'${org}','pending',1,'failed',null,now()-interval '1 minute');select org08.tick()`)
check((await kinds()).has('failed')&&(await kinds()).has('expire'),'failed delivery and expiration')
await act(admin)
const delayed={...campaign,id:id()}
await rpc('create',delayed,'campaign')
await rpc('send',{...delayed,confirm:'PUBLIER',due:'2099-01-01T00:00:00Z'},'campaign')
await sql("update org08.campaigns set due=now() where state='scheduled';update org08.outbox set due=now() where kind='publish';update profiles set is_active=false where role='super_admin';select org08.tick()")
check((await sql("select from org08.outbox where err='42501' and attempt=1")).length===1,'revoked publisher and retry')
await sql("update profiles set is_active=true where role='super_admin';update org08.outbox set due=now() where kind='publish';select org08.tick()")
check((await sql("select from org08.campaigns where state='live'")).length===1,'retry succeeded once')
await act(owner)
await sql("delete from auth.sessions where user_id=auth.uid()")
await denied(()=>rpc())
check(true,'revoked session')
await sql('set local role authenticated');await denied(()=>sql('select * from org08.recipients'));await sql('reset role;set local role anon');await denied(()=>rpc());check(true,'ACL, anon denied')
// The cluster belongs only to this run. Commit so two independent sessions can race.
await sql('reset role;commit')
const both=[client(),client()]
try{
 await Promise.all(both.map(async db=>{
  await db.connect()
  await db.query("select set_config('lab.actor',$1,false), set_config('lab.aal','aal2',false)",[admin])
 }))
 const race={...campaign,id:id()}
 await both[0].query("select public.org08_campaign('create',$1)",[race])
 const results=await Promise.allSettled(both.map(db=>db.query("select public.org08_campaign('send',$1)",[{...race,confirm:'PUBLIER'}])))
 check(results.filter(r=>r.status==='fulfilled').length===1 && results.some(r=>r.status==='rejected'&&r.reason.code==='40001'),'two concurrent publications, one conflict')
 check((await sql('select from org08.notifications where campaign=$1',race.id)).length===1,'one shared notification')
}finally{await Promise.all(both.map(db=>db.end()))}
}
run().catch(e=>{console.error(e.message,e.where,e.position);process.exitCode=1}).finally(()=>c.end())
