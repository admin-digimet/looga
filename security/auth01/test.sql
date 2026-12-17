-- Synthetic transaction on Test only. No GoTrue login.
begin;
do $$
declare v uuid:=gen_random_uuid(); second_sid uuid:=gen_random_uuid(); rec jsonb; u uuid:=gen_random_uuid(); e text:=u::text||'@example.invalid'; k uuid; o uuid; sid uuid:=gen_random_uuid();
x jsonb:=jsonb_build_object('email',e,'family','Test','given','Awa','birth','2000-01-01','phone','+2250000000000','brand','AUTH01 Lab','kind','solo','city','Abidjan','country','CI');
begin
begin
 k:=public.auth01_prepare(x||'{"family":""}');
 insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values(u,e,jsonb_build_object('auth01_intent',k),'{"auth01_email_unverified":true}');
 raise exception 'profile expected failure';
exception when check_violation then null;end;
begin
 k:=public.auth01_prepare(x||'{"kind":"admin"}');
 insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values(u,e,jsonb_build_object('auth01_intent',k),'{"auth01_email_unverified":true}');
 raise exception 'organization expected failure';
exception when check_violation then null;end;
if exists(select from auth.users where id=u) or exists(select from public.organizers where user_id=u) then raise exception 'rollback';end if;
k:=public.auth01_prepare(x);
if k is null or public.auth01_prepare(x) is not null then raise exception 'duplicate';end if;
begin
 insert into auth.users(id,email,raw_user_meta_data) values(u,e,jsonb_build_object('auth01_intent',k,'auth01_email_unverified',true));
 set constraints all immediate;
 raise exception 'client metadata was trusted';
exception when insufficient_privilege then null;end;
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values(u,e,jsonb_build_object('auth01_intent',k),'{"auth01_email_unverified":true}');
select g.id into strict o from public.organizers g join org07.profile p on p.org=g.id where g.user_id=u and g.name='AUTH01 Lab' and not g.is_suspended and not g.is_approved and p.kind='solo' and p.city='Abidjan' and p.country_code='CI';
if exists(select from org07.requests where org=o) or exists(select from auth01.intent where id=k) then raise exception 'state';end if;
if not exists(select from public.profiles where id=u and name='Awa Test' and role='organizer' and phone is null) then raise exception 'profile';end if;
insert into auth.sessions(id,user_id,created_at) values(sid,u,now());
if public.acc01_personal(u,sid,'read','{}')->>'birth' is distinct from '2000-01-01' then raise exception 'date';end if;
rec:=public.acc01_personal(u,sid,'read','{}');
perform public.acc01_personal(u,sid,'save',jsonb_build_object('revision',rec->>'revision','family','Test','given','Eva','birth','2000-01-02'));
insert into auth.sessions(id,user_id,created_at) values(second_sid,u,now());
if public.acc01_personal(u,second_sid,'read','{}')->>'name' is distinct from 'Eva Test' then raise exception 'new session';end if;
rec:=public.org07_manage(u,'read',jsonb_build_object('id',o));
if rec->>'city' is distinct from 'Abidjan' or rec->>'name' is distinct from 'AUTH01 Lab' then raise exception 'settings';end if;
perform public.org07_manage(u,'location',jsonb_build_object('id',o,'version',rec->>'version','city','Assinie'));
if public.org07_manage(u,'read',jsonb_build_object('id',o))->>'city' is distinct from 'Assinie' then raise exception 'location';end if;
k:=public.auth01_prepare(x||jsonb_build_object('email',v::text||'@example.invalid','brand','AUTH01 Two'));
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values(v,v::text||'@example.invalid',jsonb_build_object('auth01_intent',k),'{"auth01_email_unverified":true}');
begin perform public.org07_manage(v,'read',jsonb_build_object('id',o));raise exception 'org isolation';exception when insufficient_privilege then null;end;
begin perform public.acc01_personal(v,sid,'read','{}');raise exception 'session isolation';exception when insufficient_privilege then null;end;
set local role authenticated;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
if public.auth01_contact() is distinct from '+2250000000000' then raise exception 'contact';end if;
begin perform public.auth01_prepare(x);raise exception 'grants';exception when insufficient_privilege then null;end;
reset role;
set constraints all immediate;
end$$;
do $$
declare u uuid; r text;
begin
 foreach r in array array['organizer','staff','super_admin','admin','user'] loop
  u:=gen_random_uuid();
  insert into auth.users(id,email,raw_user_meta_data) values(u,u::text||'@example.invalid',jsonb_build_object('role',r,'organizer_id',gen_random_uuid()));
  if not exists(select from public.profiles where id=u and role='user') or exists(select from public.organizers where user_id=u) or exists(select from public.staff_accounts where user_id=u) then raise exception 'role';end if;
 end loop;
end$$;
select true passed;
rollback;
