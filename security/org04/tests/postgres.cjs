// Only on a new disposable cluster. Never use an external URL or existing database.
const {Client}=require('pg'),fs=require('fs'),path=require('path'),assert=require('node:assert/strict')
const {randomUUID:uuid}=require('crypto')
const home=process.env.LOCAL_S04
assert(home && path.isAbsolute(home) && fs.existsSync(home+'/lab-only'))
const open=async(database="postgres")=>{const c=new Client({host:home+'/sock',port:5432,user:'postgres',database,statement_timeout:10000});await c.connect();return c}
const read=f=>fs.readFileSync(path.resolve(__dirname,f),'utf8')
const events=[],ok=(label,condition)=>{assert(condition,label);events.push(label)}
const user='00000000-0000-4000-8000-000000000002',owner='00000000-0000-4000-8000-000000000001'
const staff=uuid(),agent=uuid(),event=uuid(),paid=uuid(),free=uuid(),other=uuid(),reviewer=uuid(),withdraw=uuid()
const one=async(c,q,p=[])=>Object.values((await c.query(q,p)).rows[0])[0]
const call=(name,...params)=>['select public.'+name+'('+params.map((_,i)=>'$'+(i+1)).join(',')+')',params]
const expectError=async(p,code)=>{try{await p}catch(e){assert.equal(e.code,code,e.message);return true}throw Error('expected '+code)}
async function run(){
 let c=await open(),a=await open(),b=await open()
 const {inventory,clone}=require('./restore.cjs')
 const close=()=>Promise.all([c,a,b].filter(db=>!db._ending).map(db=>db.end()))
 const reopen=async(reset=false)=>{
  await close();await clone(open,home,reset)
  c=await open('rf_trial');a=await open('rf_trial');b=await open('rf_trial')
 }
 try{
 const rel='../../../packages/event-time/edge-preview/'
 assert(await one(c,"select to_regclass('auth.users') is null"))
 console.log(await one(c,'select version()'))
 for(const file of ['release/rehearsal-baseline.sql','release/migration-candidate.sql','temporal-release/cv10-phase1-reservation.sql','temporal-release/cv10-phase2-admission.sql']){
 if(file.includes('migration'))await c.query("set looga.df07_release_approved='yes'")
 await c.query(read(rel+file))}
 await c.query(read('auth.sql'))
 await c.query(read('../../../looga-dashboard/docs/location/02-atomic-location-write.sql'))
 const org=await one(c,'select id from organizers where user_id=$1',[owner])
 for(const [id,role] of [[staff,'staff'],[reviewer,'admin'],[other,'organizer']]){
 await c.query("insert into auth.users(id,email) values($1,'lab.invalid')",[id])
 await c.query("insert into profiles(id,name,role) values($1,'Lab',$2) on conflict(id) do update set role=excluded.role",[id,role])}
 await c.query("insert into payout_requests(id,organizer_id,amount,method) values($1,$2,1,'wave')",[withdraw,org])
 const access=()=>one(c,`select jsonb_agg(jsonb_build_array(proname,rolname,has_function_privilege(r.oid,p.oid,'execute')) order by proname,rolname)
 from pg_proc p cross join pg_roles r where p.pronamespace='public'::regnamespace and p.proname in ('df07_can_scan_event','loc10_set_event_location','create_free_ticket')
 and r.rolname in ('anon','authenticated','service_role')`)
 const pre=await inventory(c),initialAcl=await access()
 assert.equal(initialAcl.length,9)
 await reopen()
 assert.deepEqual(await inventory(c),pre)
 await c.query("set looga.org04_candidate='isolated-rehearsal'")
 const ddl=['01-access','02-commerce','03-privileges','04-owners'].map(f=>read('../candidate/'+f+'.sql'))
 const snapshot=()=>one(c,`select md5(string_agg(entry,'|' order by entry)) from (
 select row(nspname,relname,relacl,relrowsecurity,relforcerowsecurity)::text entry from pg_class join pg_namespace on relnamespace=pg_namespace.oid where nspname in ('org04','public','auth')
 union all select row(attrelid,attname,attacl)::text from pg_attribute where attrelid in (select oid from pg_class where relnamespace='public'::regnamespace)
 union all select row(oid,proacl,proowner,prosrc)::text from pg_proc where pronamespace='public'::regnamespace
 union all select t::text from pg_policies t union all select row(tgname,tgenabled)::text from pg_trigger
 union all select rolname from pg_roles) x`)
 const baseline=()=>one(c,`select jsonb_agg(x order by x) from (
 select row(tgrelid,tgname,tgenabled)::text x from pg_trigger where tgname not like 'org04_%' and not tgisinternal
 union all select row(oid,relrowsecurity,relforcerowsecurity)::text from pg_class where relnamespace='public'::regnamespace and relkind='r'
 union all select p::text from pg_policies p where schemaname='public' and policyname not like 'org04_%') t`)
 const original=await baseline()
 const before=await snapshot()
 await c.query('begin')
 for(const sql of ddl)await c.query(sql.replace(/^begin;$/m,'').replace(/^commit;$/m,''))
 await c.query('rollback')
 ok('NR12 DDL rollback',before===await snapshot())
 await c.query('begin')
 for(const sql of ddl)await c.query(sql.replace(/^begin;$/m,'').replace(/^commit;$/m,''))
 await c.query('commit')
 ok('P10 RLS and triggers',JSON.stringify(original)===JSON.stringify(await baseline()))
 for(const role of ['anon','authenticated','service_role']){
 ok(role+' P04 seven RPC',await one(c,`select count(*)::int=7 and bool_and(not has_function_privilege($1::name,oid,'EXECUTE')) from pg_proc where pronamespace='public'::regnamespace and proname in ('df07_settle_payment','df07_reconcile_signed_payment','validate_ticket_scan','expire_stale_pending_tickets','df07_reserve_paid_ticket','df07_begin_checkout','df07_link_checkout')`,[role]))
 if(role!=='service_role'){
 ok(role+' P02 references',await one(c,"select not exists(select from pg_class where relnamespace='public'::regnamespace and relkind='r' and has_any_column_privilege($1::name,oid,'REFERENCES'))",[role]))
 ok(role+' P03 finance',await one(c,"select bool_and(not has_table_privilege($1::name,oid,'INSERT,UPDATE,DELETE') and not has_any_column_privilege($1::name,oid,'INSERT,UPDATE')) from pg_class where relnamespace='public'::regnamespace and relname in ('payments','payout_requests')",[role]))
 ok(role+' P11 sessions',await one(c,"select not has_any_column_privilege($1::name,'auth.sessions','SELECT')",[role]))
 }}
 ok('P08 local roles',await one(c,`select count(*)::int=3 and bool_and(not rolcanlogin and not rolinherit and not rolbypassrls and not exists(select from pg_auth_members where roleid=r.oid or member=r.oid)) from pg_roles r where rolname in ('looga_payment_caller','looga_inbox_executor','looga_denial_writer')`))
 await c.query("insert into events(id,organizer_id,title,category,start_at,end_at,location_name,status) values($1,$2,'Lab','concerts',now()-interval '1 hour',now()+interval '1 hour','Lab','published')",[event,org])
 for(const [id,price] of [[paid,1000],[free,0]])await c.query("insert into ticket_types(id,event_id,name,price,stock_total,stock_remaining) values($1,$2,'Lab',$3,$4,$4)",[id,event,price,price?1:8])
 await c.query("insert into staff_accounts(id,user_id,organizer_id,name) values($1,$2,$3,'Lab')",[agent,staff,org])
 const assign=()=>c.query('insert into event_staff_assignments(event_id,staff_id) values($1,$2)',[event,agent])
 await assign()
 const session=async(id)=>one(c,'insert into auth.sessions(id,user_id) values(gen_random_uuid(),$1) returning id',[id])
 const ctx=async(x,id,sid,role='authenticated')=>{
 await x.query('begin')
 assert(['authenticated','anon','service_role','looga_payment_caller','looga_inbox_executor','looga_denial_writer'].includes(role))
 await x.query('set local role '+role)
 await x.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:id,role,session_id:sid,aal:'aal2'})])}
 const actors={}
 for(const id of [staff,user,owner,reviewer,other])actors[id]=[id,await session(id)]
 const service=[null,null,'service_role'],anon=[null,null,'anon']
 const invoke=async(actor,op)=>{await ctx(a,...actor);try{let r=await one(a,...op);await a.query('commit');return r}finally{await a.query('rollback')}}
 const race=async(label,first,second,rollback=false)=>{
 await ctx(a,...first[0]);await ctx(b,...second[0])
 const x=await one(a,...first[1])
 const next=one(b,...second[1]).catch(e=>e.code)
 let blocked=false
 for(let i=0;i<80&&!blocked;i++){blocked=await one(c,'select $1::int=any(pg_blocking_pids($2::int))',[a.processID,b.processID]);if(!blocked)await new Promise(r=>setTimeout(r,10))}
 await a.query(rollback?'rollback':'commit')
 const y=await next;await b.query('commit')
 ok('waiting '+label,blocked)
 return [x,y]}
 const bind=()=>invoke(actors[staff],call('issue_scan_binding',agent,event))
 const version=()=>one(c,'select authorization_version from staff_accounts where id=$1',[agent])
 const issue=key=>invoke(actors[user],call('free_once',event,free,1,key))
 const key=uuid(),t=await issue(key)
 ok('free retry',(await issue(key)).out_ticket_id===t.out_ticket_id)
 ok('NR03 free stock',await one(c,'select stock_remaining from ticket_types where id=$1',[free])===7)
 ok('free foreign',await expectError(invoke(actors[other],call('free_once',event,free,1,key)),'42501'))
 const scan=(z,ticket=t)=>[actors[staff],call('scan_online',z.binding,z.version,event,uuid(),ticket.out_qr_code)]
 const deactivate=async()=>[actors[owner],call('set_staff_active',agent,false,await version(),uuid())]
 async function rejoin(){await c.query("delete from event_staff_assignments where staff_id=$1",[agent]);await invoke(actors[owner],call('set_staff_active',agent,true,await version(),uuid()));await assign();actors[staff]=[staff,await session(staff)];return bind()}
 let z=await bind()
 ok('no raw tickets agent',await invoke(actors[staff],['select count(*)::int from tickets'])===0)
 ok('projection',(await invoke(actors[staff],call('scan_list',agent,event,false,''))).length===1)
 ok('anonymous',await expectError(invoke(anon,call('issue_scan_binding',agent,event)),'42501'))
 ok('foreign org',await expectError(invoke(actors[other],call('set_staff_active',agent,false,await version(),uuid())),'42501'))
 ok('stale version',await expectError(invoke(actors[owner],call('set_staff_active',agent,false,-1,uuid())),'40001'))
 const firstScan=scan(z)
 const denial=['select org04.record_denial($1,$2,$3,$4,$5,$6)',[org,uuid(),other,agent,'deactivate','forbidden']]
 const writer=[null,null,'looga_denial_writer']
 ok('F28 independent denial',await invoke(writer,denial)==='inserted'&&await invoke(writer,denial)==='duplicate')
 ok('F29 foreign denied',await expectError(invoke(actors[other],['select * from org04.receipts']),'42501'))
 ok('F30 immutable',await expectError(invoke(writer,['delete from org04.receipts returning true']),'42501')&&await expectError(invoke(writer,["update org04.receipts set action='x' returning true"]),'42501'))
 ok('F09 missing sid',await expectError(invoke([staff,null],firstScan[1]),'42501'))
 ok('F10 foreign sid',await expectError(invoke([staff,actors[user][1]],firstScan[1]),'42501'))
 ok('F12 wrong version',await expectError(invoke(actors[staff],call('scan_online',z.binding,-1,event,uuid(),'lab')),'42501'))
 await c.query('update profiles set is_active=false where id=$1',[owner])
 ok('F03 inactive owner',await expectError(invoke(...await deactivate()),'42501'))
 await c.query('update profiles set is_active=true where id=$1',[owner])
 const old=await version()
 await ctx(a,...actors[owner]);await one(a,...(await deactivate())[1]);await a.query('rollback')
 ok('F08 status rollback',old===await version()&&await one(c,"select count(*)::int from org04.receipts where action='status'")===0)
 let [x,y]=await race('01',firstScan,scan(z));ok('01 one admission',x.status==='valid'&&y.status==='already_used')
 ok('F17 used',await one(c,'select status from tickets where id=$1',[t.out_ticket_id])==='used'&&await one(c,"select count(*)::int from ticket_scans where status='valid' and ticket_id=$1",[t.out_ticket_id])===1)
 const countScans=()=>one(c,'select count(*)::int from ticket_scans')
 const n=await countScans()
 ok('F18 replay scan',(await invoke(...firstScan)).status==='valid'&&n===await countScans())
 ok('F18 conflict scan',await expectError(invoke(actors[staff],call('scan_online',z.binding,z.version,event,firstScan[1][1][3],'other')),'40001'))
 const off=await deactivate()
 ;[x,y]=await race('02',scan(z,await issue(uuid())),off);ok('02 scan then deactivate',x.status==='valid'&&y.is_active===false)
 ok('F01 preserves links',Number(await version())===Number(old)+1&&await one(c,'select count(*)::int from event_staff_assignments where staff_id=$1',[agent])===1)
 ok('F05 replay status',(await invoke(...off)).request_id===y.request_id&&Number(await version())===Number(old)+1)
 ok('F06 conflict status',await expectError(invoke(actors[owner],call('set_staff_active',agent,true,old,off[1][1][3])),'40001'))
 ok('F07 historical links',await expectError(invoke(actors[owner],call('set_staff_active',agent,true,await version(),uuid())),'42501'))
 ok('revoked binding',await expectError(invoke(...scan(z)),'42501'))
 z=await rejoin()
 ;[x,y]=await race('03',await deactivate(),scan(z));ok('03 deactivate then scan',y==='42501')
 z=await rejoin()
 ;[x,y]=await race('04',[[null,null,'service_role'],['delete from event_staff_assignments where staff_id=$1 returning true',[agent]]],scan(z))
 ok('04 assignment removal',y==='42501')
 const reserve=k=>[service,call('checkout_once',user,event,paid,1,k)]
 ok('no service settle',await one(c,"select not has_function_privilege('service_role','public.settle_once(text,text,uuid,uuid,uuid,uuid,integer,text,text)','execute')"))
 ok('private tables RLS',await one(c,"select count(*)::int from pg_class where relnamespace='org04'::regnamespace and relkind='r' and relforcerowsecurity and relrowsecurity")===9)
 ok('caller no table',await one(c,"select not has_table_privilege('looga_payment_caller','public.payments','select,insert,update,delete')"))
 ok('no payment bypass',await one(c,"select not rolbypassrls from pg_roles where rolname='looga_payment_caller'"))
 ok('disabled expiry',await expectError(invoke(service,call('expire_verified')),'P0001'))
 const rid=uuid()
 ;[x,y]=await race('05',reserve(rid),reserve(uuid()));ok('05 last seat',x.action==='create'&&y==='23514')
 ok('retry uncertain',(await invoke(...reserve(rid))).action==='reconcile')
 ok('replay mismatch',await expectError(invoke(service,call('checkout_once',user,event,paid,2,rid)),'22023'))
 ok('capacity guarded',await expectError(c.query('update ticket_types set stock_total=2 where id=$1',[paid]),'23514'))
 const ticket=x.ticket_id
 const settle=(ch,result='success',tid=ticket,intent=rid)=>[[null,null,'looga_payment_caller'],call('settle_once',ch.repeat(64),'lab-'+tid,tid,intent,user,event,1020,'XOF',result)]
 const accept=op=>invoke([null,null,'looga_inbox_executor'],call('accept_verified_notification',...op[1][1]))
 ok('F19 no inbox',await expectError(invoke(...settle('a')),'42501'))
 ok('caller cannot ingest',await expectError(invoke(settle('a')[0],call('accept_verified_notification',...settle('a')[1][1])),'42501'))
 await accept(settle('a'));await accept(settle('a'))
 ok('F20 unique inbox',await one(c,'select count(*)::int from org04.notices')===1)
 await accept(settle('b'));await accept(settle('c','failed'))
 ok('F24 waiting link',await invoke(...settle('a'))==='await_link'&&await one(c,"select status from tickets where id=$1",[ticket])==='pending')
 const early=await one(c,"select count(*)::int from notifications where data->>'ticket_id'=$1 and title='Paiement confirmé'",[ticket])
 assert.equal(early,0)
 ok('F21 divergent digest',await expectError(invoke(...settle('a','failed')),'40001'))
 await invoke(service,call('link_once',ticket,rid,'lab-'+ticket,'https://example.invalid/pay',1020))
 await ctx(a,...settle('a')[0]);await one(a,...settle('a')[1]);await a.query('rollback')
 ok('F27 rollback settlement',await one(c,"select status from tickets where id=$1",[ticket])==='pending'&&await one(c,"select count(*)::int from org04.terminals")===0&&await one(c,"select stock_remaining from ticket_types where id=$1",[paid])===1)
 ;[x,y]=await race('06',settle('a'),settle('b'));ok('06 simultaneous confirmations',x==='success'&&y==='duplicate')
 ok('stock once',await one(c,'select stock_remaining from ticket_types where id=$1',[paid])===0)
 ok('receipt once',await one(c,'select count(*)::int from org04.terminals')===1)
 ok('lost response',await invoke(...settle('a'))==='success')
 ok('contradiction',await invoke(...settle('c','failed'))==='review')
 await c.query('insert into org04.expiry_config values(true,30)')
 const orphan=uuid()
 await c.query("insert into tickets(id,user_id,event_id,ticket_type_id,ticket_number,qr_code,quantity,total_price,status,created_at) values($1,$2,$3,$4,'LAB-OLD','OLD',1,1000,'pending',now()-interval '2 hours')",[orphan,user,event,paid])
 await c.query("insert into org04.decisions(target,kind) values($1,'absence_verified')",[orphan])
 const expire=[service,call('expire_verified')]
 const late=settle('d','success',orphan,uuid());await accept(late)
 ;[x,y]=await race('07',expire,late)
 ok('07 orphan then late notice',x===1&&y==='review')
 // Fresh intent with reserved stock, not a replay of case 06.
 await c.query('update ticket_types set stock_total=3 where id=$1',[paid])
 const rid2=uuid(), second=(await invoke(...reserve(rid2))).ticket_id
 await c.query("update tickets set created_at=now()-interval '3 hours' where id=$1",[second])
 ok('protected stale checkout',await invoke(...expire)===0)
 const link=call('link_once',second,rid2,'lab-'+second,'https://example.invalid/checkout',1020)
 await invoke(service,link)
 ok('link replay',await invoke(service,link)==='linked')
 ok('checkout resume',(await invoke(...reserve(rid2))).action==='resume')
 const confirm=settle('e','success',second,rid2)
 await accept(confirm)
 await ctx(a,...confirm[0]);ok('08 confirmation',await one(a,...confirm[1])==='success');await ctx(b,...service)
 ok('08 busy expiration skipped',await one(b,...expire[1])===0);await b.query('commit');await a.query('commit')
 ok('08 paid unaffected',await invoke(...expire)===0&&await one(c,"select status from tickets where id=$1",[second])==='valid')
 const rid3=uuid(), third=(await invoke(...reserve(rid3))).ticket_id
 const wrong=settle('f','success',third,rid3);wrong[1][1][6]=1
 await accept(wrong)
 ok('wrong amount to review',await invoke(...wrong)==='review')
 ok('uncertain hold preserved',await expectError(invoke(...reserve(uuid())),'23514'))
 ok('no false receipt',await one(c,'select count(*)::int from org04.terminals where ticket=$1',[third])===0)
 ok('cannot change price during hold',await expectError(c.query('update ticket_types set price=price+1 where id=$1',[paid]),'23514'))
 ok('checkout unauthenticated',await expectError(invoke(anon,reserve(uuid())[1]),'42501'))
 ok('ordinary settlement denied',await expectError(invoke(actors[user],confirm[1]),'42501'))
 ok('no payment caller access to checkout',await expectError(invoke(confirm[0],reserve(uuid())[1]),'42501'))
 ok('buyer sees own history',await invoke(actors[user],['select count(*)::int from tickets'])>0)
 ok('other profile sees no sales',await invoke(actors[other],['select count(*)::int from tickets'])===0)
 ok('owner retains sales',await invoke(actors[owner],['select count(*)::int from tickets'])>0)
 const payout=[actors[owner],["insert into payout_requests(organizer_id,amount,method) values($1,1,'wave') returning true",[org]]]
 const denied=async(conn)=>{await ctx(conn,...payout[0]);try{return await expectError(one(conn,...payout[1]),'42501')}finally{await conn.query('rollback')}}
 ok('09 payouts both closed',(await Promise.all([denied(a),denied(b)])).every(Boolean))
 ok('NR09 approval denied',await expectError(invoke(actors[reviewer],call('review_pending',withdraw,'approved')),'42501'))
 ok('NR09 paid denied',await expectError(invoke(actors[reviewer],call('review_pending',withdraw,'paid')),'42501'))
 ok('NR09 unchanged',await one(c,'select status from payout_requests where id=$1',[withdraw])==='pending')
 const denial2=[denial[0],[org,uuid(),other,agent,'deactivate','forbidden']]
 ;[x,y]=await race('10',[writer,denial2],[writer,denial2],true);ok('10 rollback waiting writer',x==='inserted'&&y==='inserted')
 ok('single audit',await one(c,"select count(*)::int from org04.receipts where request_id=$1",[denial2[1][1]])===1)
 ok('NR09 reject denied',await expectError(invoke(actors[reviewer],call('review_pending',withdraw,'rejected')),'42501'))
 await assign();actors[staff]=[staff,await session(staff)];z=await bind()
 await invoke(actors[staff],call('revoke_scan_binding'))
 ok('logout replay',await expectError(bind(),'42501'))
 for(const change of ["update profiles set is_active=false where role='staff'","update organizers set is_suspended=true"]){
 actors[staff]=[staff,await session(staff)];z=await bind();await c.query(change)
 ok('invalidated '+change.split(' ')[1],await expectError(invoke(...scan(z)),'42501'))
 await c.query(change.replace('false','TRUE').replace('true','false'))}
 for(const role of ['anon','authenticated']){
 ok(role+' tables',await one(c,"select count(*)::int from pg_tables where schemaname='public' and has_table_privilege($1::name,format('%I.%I',schemaname,tablename),'TRUNCATE,REFERENCES,TRIGGER')",[role])===0)
 ok(role+' columns',await one(c,"select count(*)::int from information_schema.columns where table_schema='public' and table_name in ('tickets','payments','payout_requests') and has_column_privilege($1::name,format('%I.%I',table_schema,table_name),column_name,'INSERT,UPDATE')",[role])===0)
 ok(role+' legacy',await one(c,"select count(*)::int from pg_proc where pronamespace='public'::regnamespace and proname in ('validate_ticket_scan','expire_stale_pending_tickets','df07_settle_payment','df07_begin_checkout') and has_function_privilege($1::name,oid,'execute')",[role])===0)}
 const lateSession=await session(staff)
 await c.query("update auth.sessions set created_at=now()-interval '6 minutes' where id=$1",[lateSession])
 ok('recent session required',await expectError(invoke([staff,lateSession],call('issue_scan_binding',agent,event)),'42501'))
 const sid=await session(staff);actors[staff]=[staff,sid]
 z=await bind()

 const deadline=await one(c,'select until_at::text from org04.bindings where sid=$1',[sid])
 ok('EX06 absolute cap',await one(c,"select b.until_at<=s.created_at+interval '15 minutes' from org04.bindings b join auth.sessions s on b.sid=s.id where s.id=$1",[sid]))
 ok('fixed expiry',(await bind()).binding===z.binding&&deadline===await one(c,'select until_at::text from org04.bindings where sid=$1',[sid]))
 await c.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[sid])
 ok('F11 expired session',await expectError(invoke(...scan(z)),'42501'))
 await c.query("delete from auth.sessions where id=$1",[sid])
 ok('revoked Auth row',await expectError(bind(),'42501'))
 ok('staff no cases',await expectError(invoke(actors[user],call('payment_cases')),'42501'))
 ok('administrative case',(await invoke(actors[reviewer],call('payment_cases',orphan))).length===1)
 ok('no raw services',await one(c,"select not has_table_privilege('service_role','public.payments','UPDATE,INSERT,DELETE')"))
 ok('unpaid expiration idempotent',await invoke(...expire)===0)
 ok('no paid stock restored',await one(c,'select stock_remaining from ticket_types where id=$1',[paid])===1)
 ok('no unscoped caller',await expectError(invoke(anon,call('expire_verified')),'42501'))
 ok('old RPC inaccessible',await one(c,"select not has_function_privilege('authenticated','public.expire_stale_pending_tickets(integer)','execute')"))
 for(const role of ['anon','authenticated','service_role','looga_payment_caller']){
 ok(role+' private closed',await one(c,"select not has_schema_privilege($1::name,'org04','usage') and not exists(select from pg_proc where pronamespace='org04'::regnamespace and has_function_privilege($1::name,oid,'execute')) and not has_table_privilege($1::name,'org04.decisions','select,insert,update,delete')",[role]))
 }
 const rid4=uuid(), type4=uuid()
 await c.query("insert into ticket_types(id,event_id,name,price,stock_total,stock_remaining) values($1,$2,'Other',1000,1,1)",[type4,event])
 const last=(await invoke(service,call('checkout_once',user,event,type4,1,rid4))).ticket_id
 await invoke(service,call('link_once',last,rid4,'lab-'+last,'https://example.invalid/failed',1020))
 await accept(settle('0','failed',last,rid4))
 ok('F26 failed',await invoke(...settle('0','failed',last,rid4))==='failed'&&await one(c,'select status from tickets where id=$1',[last])==='cancelled'&&await one(c,'select stock_remaining from ticket_types where id=$1',[type4])===1)
 const newSid=await session(staff);actors[staff]=[staff,newSid]
 await invoke(actors[staff],call('revoke_scan_binding'))
 ok('revoke before issue',await expectError(bind(),'42501'))
 actors[staff]=[staff,await session(staff)];z=await bind()
 const foreignEvent=uuid()
 await c.query("insert into events(id,organizer_id,title,category,start_at,end_at,location_name,status) values($1,$2,'Other','concerts',now()-interval '1 hour',now()+interval '1 hour','Lab','published')",[foreignEvent,org])
 const typeB=uuid()
 await c.query("insert into ticket_types(id,event_id,name,price,stock_total,stock_remaining) values($1,$2,'Free',0,1,1)",[typeB,foreignEvent])
 const cross=await invoke(actors[user],call('free_once',foreignEvent,typeB,1,uuid()))
 ok('F15 other event',(await invoke(...scan(z,cross))).status==='invalid'&&await one(c,'select status from tickets where id=$1',[cross.out_ticket_id])==='valid')
 await c.query("update events set end_at=now()-interval '1 minute' where id=$1",[event])
 ok('F16 event over',await expectError(invoke(...scan(z)),'42501'))
 await c.query("alter table org04.receipts add constraint lab_failure check(action<>'status') not valid")
 const oldV=await version()
 ok('F08 forced receipt failure',await expectError(invoke(...await deactivate()),'23514')&&oldV===await version()&&await one(c,'select is_active from staff_accounts where id=$1',[agent]))
 for(const role of ['anon','authenticated','service_role']){
 ok(role+' P06 no private creation',await one(c,"select not has_schema_privilege($1::name,'org04','usage,create')",[role]))
 }
 const anonEvent=await invoke(anon,['select count(*)::int from events where id=$1',[foreignEvent]])
 const clientEvent=await invoke(actors[user],['select count(*)::int from events where id=$1',[foreignEvent]])
 ok('NR01 NR02 published event',anonEvent===1&&clientEvent===1)
 ok('NR09 underlying freeze',await expectError(c.query("update payout_requests set status='rejected' where id=$1",[withdraw]),'42501')&&await one(c,"select status from payout_requests where id=$1",[withdraw])==='pending')
 ok('history readable',await invoke(service,['select status from payout_requests where id=$1',[withdraw]])==='pending')
 ok('P05 preserved three ACL',JSON.stringify(initialAcl)===JSON.stringify(await access()))
 const legacy=call('create_free_ticket',foreignEvent,typeB,1)
 await c.query("update ticket_types set stock_total=3 where id=$1",[typeB])
 const first=await invoke(actors[user],legacy)
 ok('P05 legacy retry',!!first&&first===await invoke(actors[user],legacy)&&await one(c,'select stock_remaining from ticket_types where id=$1',[typeB])===1)
 ok('P05 missing session',await expectError(invoke([user,null],legacy),'42501'))
 ok('P05 legacy guest refused',await expectError(invoke(anon,legacy),'42501'))
 ok('P08 isolated membership',await one(c,`select count(*)=14 and bool_and(not rolsuper and not rolbypassrls and not rolcreaterole and not rolcanlogin and not rolinherit and not exists(select from pg_auth_members where roleid=r.oid or member=r.oid)) from pg_roles r where rolname like 'org04%owner' or rolname in ('looga_payment_caller','looga_denial_writer','looga_inbox_executor')`))
 ok('P12 no SET or INHERIT',await one(c,`select not exists(select from pg_roles client cross join pg_roles tech where client.rolname in ('anon','authenticated','authenticator','service_role') and (tech.rolname like 'org04%owner' or tech.rolname like 'looga%') and (pg_has_role(client.oid,tech.oid,'SET') or pg_has_role(client.oid,tech.oid,'USAGE') or pg_has_role(client.oid,tech.oid,'MEMBER')))`))
 ok('P09 protected definers',await one(c,`select count(*)>=16 and bool_and(proconfig @> array['search_path=pg_catalog'] and not r.rolbypassrls and not r.rolcanlogin) from pg_proc p join pg_roles r on p.proowner=r.oid where r.rolname like 'org04%owner' and prosecdef`))
 ok('P11 private Auth',await one(c,`select not exists(select from pg_roles r where (rolname like 'org04%owner' or rolname like 'looga%') and has_any_column_privilege(r.oid,'auth.sessions','select,update,insert'))`))
 ok('P09 caller scope',await one(c,`select not exists(select from pg_class where relnamespace in ('public'::regnamespace,'org04'::regnamespace) and relkind='r' and (has_table_privilege('looga_payment_caller',oid,'select,insert,update,delete,truncate,references,trigger') or has_any_column_privilege('looga_payment_caller',oid,'select,insert,update,references')))`))
 ok('receipt required on paid transition',await expectError(c.query("update tickets set status='valid' where id=$1",[third]),'23514')&&await one(c,'select status from tickets where id=$1',[third])==='pending')
 ok('P05 service without session denied',await expectError(invoke(service,legacy),'42501'))
 ok('P09 no private issuer',await one(c,`select bool_and(not has_function_privilege(r.oid,p.oid,'EXECUTE')) from pg_roles r cross join pg_proc p where r.rolname in ('anon','authenticated','service_role','looga_payment_caller','looga_inbox_executor') and p.pronamespace='org04'::regnamespace`))
 ok('P08 no inherited write path',await one(c,`select not exists(select from pg_roles r cross join pg_proc p where r.rolname in ('anon','authenticated','service_role','looga_payment_caller','looga_inbox_executor') and p.proname in ('df07_settle_payment','df07_reconcile_signed_payment','issue_free','validate_ticket_scan') and has_function_privilege(r.oid,p.oid,'execute'))`))
 ok('P08 no untrusted path',await one(c,`select bool_and(coalesce(proconfig @> array['search_path=pg_catalog'],false)) from pg_proc where prosecdef and (pronamespace='org04'::regnamespace or proowner in (select oid from pg_roles where rolname like 'org04%owner'))`))
 ok('P12 denied role switch',await (async()=>{await a.query('begin;set local session authorization authenticated');try{return await expectError(a.query('set local role org04_payment_owner'),'42501')}finally{await a.query('rollback')}})())
 ok('NR04 old checkout denied',await expectError(invoke(service,call('df07_begin_checkout',user,event,paid,1,uuid())),'42501'))
 ok('NR05 old scan denied',await expectError(invoke(actors[staff],call('validate_ticket_scan','fixture',event,staff,'lab')),'42501'))
 ok('NR10 exactly one notification',await one(c,"select count(*)::int from notifications where data->>'ticket_id'=$1 and title='Paiement confirmé'",[ticket])===1)
 const applied=await inventory(c)
 assert.notDeepEqual(applied,pre)
 await reopen(true)
 const restored=await inventory(c)
 assert.deepEqual(restored,pre)
 ok('NR12 committed restore',JSON.stringify(initialAcl)===JSON.stringify(await access())&&await one(c,"select to_regnamespace('org04') is null"))
 const baselineEvent=uuid(),baseType=uuid()
 await c.query("insert into events(id,organizer_id,title,category,start_at,end_at,location_name,status) values($1,$2,'Baseline','concerts',now()-interval '1 hour',now()+interval '1 hour','Lab','published')",[baselineEvent,org])
 await c.query("insert into ticket_types(id,event_id,name,price,stock_total,stock_remaining) values($1,$2,'Free',0,1,1)",[baseType,baselineEvent])
 ok('NR12 restored catalog',await invoke(anon,['select count(*)::int from events where id=$1',[baselineEvent]])===1)
 ok('NR12 restored free path',!!await invoke(actors[user],call('create_free_ticket',baselineEvent,baseType,1))&&await one(c,'select stock_remaining from ticket_types where id=$1',[baseType])===0)
 ok('NR12 restored historical guard',await invoke(actors[user],call('df07_can_scan_event',baselineEvent))===false)
 console.log(JSON.stringify({passed:events.length,events,restoration:{pre,applied,restored}},null,2))
 }finally{await close()}}
run().catch(e=>{console.error(events.length,e.message,e.where,e.stack.split('\n').slice(1,4));process.exitCode=1})
