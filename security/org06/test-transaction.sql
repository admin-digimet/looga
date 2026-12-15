-- Test only. All identities are generated here. Simulated authenticated role, no GoTrue login.
begin;
set local lock_timeout='3s';
do $test$
declare u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); o uuid; a uuid; e uuid; sid uuid:=gen_random_uuid(); sid2 uuid:=gen_random_uuid(); r jsonb; item jsonb;
begin
insert into auth.users(id,email,raw_user_meta_data) values(u,u::text||'@example.invalid','{}'),(v,v::text||'@example.invalid','{}');
update public.profiles set role=case when id=u then 'organizer' else 'staff' end,is_active=true where id in(u,v);
insert into public.organizers(user_id,name,is_approved,is_suspended) values(u,'ORG06 Lab',true,false) returning id into o;
insert into public.staff_accounts(user_id,organizer_id,name) values(v,o,'ORG06 Lab') returning id into a;
insert into public.events(organizer_id,title,category,location_name,start_at,end_at,status,timezone) values(o,'ORG06 Lab','concerts','Lab',now()-interval '1 hour',now()+interval '1 hour','published','Africa/Abidjan') returning id into e;
insert into auth.sessions(id,user_id,created_at) values(sid,u,clock_timestamp());
item:=jsonb_build_object('agent',a,'event',e);
set local role authenticated;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
r:=public.org06_change('create',jsonb_build_array(item));
if r->>'ok' is distinct from 'true' then raise exception 'create failed';end if;
r:=public.org06_board();
if jsonb_array_length(r->'links')<>1 then raise exception 'board'; end if;
item:=item||jsonb_build_object('revision',r#>>'{links,0,revision}');
reset role;
insert into auth.sessions(id,user_id,created_at) values(sid2,v,clock_timestamp());
set local role authenticated;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',v,'session_id',sid2)::text,true);
if not exists(select from public.event_staff_assignments where event_id=e and staff_id=a) then raise exception 'visibility';end if;
perform public.issue_scan_binding(a,e);
if public.org06_change('remove',jsonb_build_array(item))->>'ok' is distinct from 'false' then raise exception 'staff write';end if;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
if public.org06_change('remove',jsonb_build_array(item))->>'ok' is distinct from 'true' then raise exception 'remove';end if;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',v,'session_id',sid2)::text,true);
begin perform public.issue_scan_binding(a,e);raise exception 'old session';exception when insufficient_privilege then null;end;
reset role;
end $test$;
select true as synthetic_sql_pass;
rollback;
