-- Synthetic transaction on Test only. No GoTrue login.
begin;
do $$
declare vsid uuid:=gen_random_uuid(); photo_id uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); second_sid uuid:=gen_random_uuid(); rec jsonb; u uuid:=gen_random_uuid(); e text:=u::text||'@example.invalid'; k uuid; o uuid; sid uuid:=gen_random_uuid();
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
-- Model a pre-ACC01 organizer with no private profile row.
insert into auth.users(id,email,raw_user_meta_data) values(v,v::text||'@example.invalid','{"name":"Legacy Lab"}');
update public.profiles set role='organizer' where id=v;
insert into public.organizers(user_id,name,is_approved,is_suspended) values(v,'Legacy Studio',false,false);
insert into auth.sessions(id,user_id,created_at) values(vsid,v,now());
set local role service_role;
rec:=public.acc01_personal(v,vsid,'read','{}');
if rec->>'name' is distinct from 'Legacy Lab' or rec->>'revision' is not null then raise exception 'legacy';end if;
rec:=public.cor_v2_contact(v,vsid,null,'+2250000000003');
perform public.cor_v2_contact(v,vsid,(rec->>'revision')::uuid,'+2250000000004');
if public.cor_v2_contact(v,vsid,null,null)#>>'{}' is distinct from '+2250000000004' then raise exception 'legacy phone';end if;
begin perform public.cor_v2_contact(u,vsid,null,'+2250000000005');raise exception 'cross write';exception when insufficient_privilege then null;end;
rec:=public.acc01_personal(u,sid,'read','{}');
rec:=public.acc01_personal(u,sid,'save',jsonb_build_object('revision',rec->>'revision','family','Exemple','given','Eva','birth','2000-02-29','photo',photo_id));
rec:=public.acc01_personal(u,second_sid,'read','{}');
if rec->>'photo' is distinct from photo_id::text or rec->>'birth' is distinct from '2000-02-29' or rec->>'name' is distinct from 'Eva Exemple' then raise exception 'profile persistence';end if;
perform public.acc01_personal(u,sid,'save',jsonb_build_object('revision',rec->>'revision','photo',null));
rec:=public.acc01_personal(u,second_sid,'read','{}');
if rec->>'photo' is not null or jsonb_array_length(public.acc01_security(u,sid,'devices'))<>2 then raise exception 'photo or devices';end if;
reset role;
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
