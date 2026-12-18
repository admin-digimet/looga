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
rec:=public.acc01_personal(u,sid,'read','{}');
set local role service_role;
perform public.cor_v2_contact(u,sid,(rec->>'revision')::uuid,'+2250000000001');
if public.cor_v2_contact(u,second_sid,null,null)#>>'{}' is distinct from '+2250000000001' then raise exception 'phone'; end if;
begin perform public.cor_v2_contact(u,sid,(rec->>'revision')::uuid,'+2250000000002');raise exception 'stale allowed';exception when raise_exception then if sqlerrm <> 'conflict' then raise;end if;end;
begin perform public.cor_v2_contact(v,sid,null,null);raise exception 'cross';exception when insufficient_privilege then null;end;
perform public.acc01_security(u,sid,'devices');
reset role;
set local role authenticated;
begin perform public.cor_v2_contact(u,sid,null,null);raise exception 'direct';exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
perform name,avatar_url,role,is_active from public.profiles where id=u;
if not found then raise exception 'profile denied';end if;
begin perform phone from public.profiles where id=u;raise exception 'phone exposed';exception when insufficient_privilege then null;end;
if public.auth01_contact() is distinct from '+2250000000001' then raise exception 'wallet';end if;
rec:=public.org08_inbox();
perform public.org08_inbox('preferences',jsonb_build_object('revision',rec->'revision','key','sales','value',false));
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',second_sid)::text,true);
if public.org08_inbox()#>>'{settings,sales}' is distinct from 'false' then raise exception 'prefs';end if;
reset role;set constraints all immediate; end$$;
select true passed;rollback;
