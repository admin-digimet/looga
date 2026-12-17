-- Synthetic transaction on Test only. No GoTrue login.
begin;
do $$
declare u uuid:=gen_random_uuid(); e text:=u::text||'@example.invalid'; k uuid; o uuid; sid uuid:=gen_random_uuid();
x jsonb:=jsonb_build_object('email',e,'family','Test','given','Awa','birth','2000-01-01','phone','+2250000000000','brand','AUTH01 Lab','kind','solo','city','Abidjan','country','CI');
begin
begin
 k:=public.auth01_prepare(x||'{"family":""}');
 insert into auth.users(id,email,raw_user_meta_data) values(u,e,jsonb_build_object('auth01_intent',k));
 raise exception 'profile expected failure';
exception when check_violation then null;end;
begin
 k:=public.auth01_prepare(x||'{"kind":"admin"}');
 insert into auth.users(id,email,raw_user_meta_data) values(u,e,jsonb_build_object('auth01_intent',k));
 raise exception 'organization expected failure';
exception when check_violation then null;end;
if exists(select from auth.users where id=u) or exists(select from public.organizers where user_id=u) then raise exception 'rollback';end if;
k:=public.auth01_prepare(x);
if k is null or public.auth01_prepare(x) is not null then raise exception 'duplicate';end if;
insert into auth.users(id,email,raw_user_meta_data) values(u,e,jsonb_build_object('auth01_intent',k));
select g.id into strict o from public.organizers g join org07.profile p on p.org=g.id where g.user_id=u and g.name='AUTH01 Lab' and not g.is_suspended and not g.is_approved and p.kind='solo' and p.city='Abidjan' and p.country_code='CI';
if exists(select from org07.requests where org=o) or exists(select from auth01.intent where id=k) then raise exception 'state';end if;
if not exists(select from public.profiles where id=u and name='Awa Test' and role='organizer' and phone is null) then raise exception 'profile';end if;
insert into auth.sessions(id,user_id,created_at) values(sid,u,now());
if public.acc01_personal(u,sid,'read','{}')->>'birth' is distinct from '2000-01-01' then raise exception 'date';end if;
set local role authenticated;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
if public.auth01_contact() is distinct from '+2250000000000' then raise exception 'contact';end if;
begin perform public.auth01_prepare(x);raise exception 'grants';exception when insufficient_privilege then null;end;
reset role;
end$$;
select true passed;
rollback;
