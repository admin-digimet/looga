set local looga.org04_candidate='qkmfnrwqjmecpkgbjfjk-v4';
do $$begin if (select array_agg(md5(pg_get_functiondef(oid)) order by md5(pg_get_functiondef(oid))) from pg_proc where pronamespace='public'::regnamespace and prokind='f') is distinct from array['0b9562624caea4c9cca3b7c41949bf0f', '144b51e751382be45e9031df41271760', '2b7c759b0900bc83a0535ef90ab0e52c', '352d5b8e1920d4d64700cd8252c268a1', '45f9aa69853f080974755dfcf94817a4', '46da9230801295f8d78a7dbbf0100719', '46f414522b9190131284b94603d5fa9e', '580f7a66c9d2c8ebea1d9c217161b105', '607f5d4add7a630b4641f71ba29bc776', '64d9e17e3c2e66b38b36969e466de234', '72807c714949455acbaad0fb653a9df5', '78388184c00f37e1707e6dec53e6bf20', '86ce070960c596473ed7471153135077', '914509d020712d0c31f308be3acaa811', 'a5eef46712abb192e9557a4139d3cf8a', 'b09eab11cf3b2b91c2048fd1490e7b4d', 'b12a5013216205546858745daefc93be', 'd021c13c9a4d1850e67abf2ffc01fda0', 'd9521041c29413ac030ab00e43bb9c1e', 'de0a04f559914505b91917037d18861c', 'f6da0e4442f65cbc18639f6c3ba70d71'] then raise exception 'RPC drift'; end if;end $$;
-- Test-only. Metadata snapshot before any changes. No customer mutation.
set local search_path=pg_catalog,public;
set local lock_timeout='3s';
set local statement_timeout='25s';
lock table public.events, public.ticket_types, public.tickets, public.payments, public.ticket_scans,
 public.payout_requests, public.organizers, public.staff_accounts, public.event_staff_assignments,
 public.profiles, public.notifications in share row exclusive mode;
do $$begin
 if current_user<>'postgres' or to_regnamespace('org04') is not null
 or exists(select from pg_roles where rolname like 'org04%owner' or rolname in ('looga_payment_caller','looga_inbox_executor','looga_denial_writer'))
 or exists(select from pg_trigger where tgname like 'org04_%')
 or exists(select from pg_policy where polname like 'org04_%')
 then raise exception 'Incompatible target';end if;
end $$;
create schema org04_s09_backup;
revoke all on schema org04_s09_backup from public,anon,authenticated,service_role,authenticator;
create table org04_s09_backup.baseline(item text primary key, value jsonb not null);
revoke all on org04_s09_backup.baseline from public,anon,authenticated,service_role,authenticator;
alter table org04_s09_backup.baseline enable row level security;
alter table org04_s09_backup.baseline force row level security;
insert into org04_s09_backup.baseline
select 'functions',jsonb_agg(jsonb_build_object('sig',p.oid::regprocedure::text,'owner',pg_get_userbyid(proowner),
 'ddl',pg_get_functiondef(p.oid),'acl',coalesce(proacl,acldefault('f',proowner))::text))
from pg_proc p where pronamespace='public'::regnamespace and prokind='f'
union all select 'relations',jsonb_agg(jsonb_build_object('name',relname,'owner',pg_get_userbyid(relowner),'kind',relkind,
 'acl',relacl::text,'rls',relrowsecurity,'force',relforcerowsecurity)) from pg_class where relnamespace='public'::regnamespace and relkind in ('r','S','v')
union all select 'columns',jsonb_agg(jsonb_build_object('name',relname,'col',attname,'type',format_type(atttypid,atttypmod),'acl',attacl::text,
 'default',pg_get_expr(adbin,adrelid),'required',attnotnull)) from pg_class c join pg_attribute a on a.attrelid=c.oid
 left join pg_attrdef d on d.adrelid=c.oid and d.adnum=a.attnum where c.relnamespace='public'::regnamespace and relkind='r' and attnum>0 and not attisdropped
union all select 'policies',jsonb_agg(to_jsonb(x)) from pg_policies x where schemaname='public'
union all select 'indexes',jsonb_agg(to_jsonb(x)) from pg_indexes x where schemaname='public'
union all select 'triggers',jsonb_agg(jsonb_build_array(pg_get_triggerdef(t.oid),tgenabled)) from pg_trigger t join pg_class c on t.tgrelid=c.oid where relnamespace='public'::regnamespace and not tgisinternal
union all select 'constraints',jsonb_agg(jsonb_build_array(conrelid::regclass::text,conname,pg_get_constraintdef(oid))) from pg_constraint where connamespace='public'::regnamespace
union all select 'membership',jsonb_agg(to_jsonb(m)) from pg_auth_members m where m.member in ('postgres'::regrole,'authenticator'::regrole,'authenticated'::regrole,'anon'::regrole,'service_role'::regrole)
union all select 'defaults',jsonb_agg(to_jsonb(d)) from pg_default_acl d where defaclrole=current_user::regrole;
-- Existing business columns are never rewritten. Store hashes only.
do $$declare n text;begin
 foreach n in array array['events','ticket_types','tickets','payments','ticket_scans','staff_accounts','profiles','organizers','event_staff_assignments','payout_requests','notifications'] loop
 execute format('insert into org04_s09_backup.baseline select %L,jsonb_build_array(count(*),md5(coalesce(string_agg(md5(to_jsonb(t)::text),'''' order by id),''''))) from public.%I t','data.'||n,n);
 end loop;
end $$;
-- Candidat de laboratoire. Prérequis DF07 et CV10, jamais auto-appliqué.
do $gate$
begin
 if current_setting('looga.org04_candidate',true) is distinct from 'qkmfnrwqjmecpkgbjfjk-v4'
 then raise exception 'ORG04 non autorisé'; end if;
end $gate$;
set local lock_timeout='3s';
set local statement_timeout='20s';
set local transaction_timeout='30s';
do $preflight$
begin
 if current_user<>'postgres' or exists(select from public.payments where status='pending' or created_at>now()-interval '15 minutes')
 or exists(select from public.tickets where status='pending')
 or exists(select from public.events where status in ('active','published') and (end_at is null or end_at>now()) and (start_at is null or start_at<=now()))
 or exists(select from public.ticket_scans where scanned_at>now()-interval '15 minutes')
 or exists(select from pg_stat_activity where datname=current_database() and pid<>pg_backend_pid() and backend_type='client backend' and state is distinct from 'idle')
 then raise exception 'ORG04 activity or invalid owner';end if;
end $preflight$;
-- 02 through 04 must run in this same connection and transaction.
select set_config('looga.org04_transaction',pg_current_xact_id()::text,true);
create schema org04;
revoke all on schema org04 from public,anon,authenticated,service_role;
alter default privileges in schema org04 revoke execute on functions from public;
create table org04.decisions(id bigint generated always as identity primary key,
 at_time timestamptz not null default clock_timestamp(),actor uuid,kind text not null,target uuid not null,detail text);
create table org04.bindings(sid uuid not null,staff uuid not null,actor uuid not null,version bigint not null,
 binding uuid not null unique default gen_random_uuid(),until_at timestamptz not null,revoked_at timestamptz,
 last_iat bigint not null default 0,primary key(sid,staff));
create table org04.receipts(
 org uuid not null, request_id uuid not null, actor uuid not null, action text not null,
 fingerprint bytea not null, result jsonb not null, recorded_at timestamptz not null default clock_timestamp(),
 primary key(org,request_id));
create table org04.signed_out(sid uuid primary key);
alter table public.staff_accounts add column authorization_version bigint not null default 0,
 add column authorization_changed_at timestamptz;
-- Auth USAGE cannot be delegated by the hosted postgres role.
-- Return only the caller identity or assurance, never session rows or the raw JWT.
create function org04.actor() returns uuid language sql stable security definer set search_path=pg_catalog
 as $$select auth.uid()$$;
create function org04.assurance() returns text language sql stable security definer set search_path=pg_catalog
 as $$select auth.jwt()->>'aal'$$;
create function org04.gate() returns trigger language plpgsql set search_path=pg_catalog as $$
begin perform pg_advisory_xact_lock(406017); return null; end $$;
-- One common transaction gate, including non-RPC writers. No network calls under this lock.
do $$ declare t text; begin
 foreach t in array array['events','ticket_types','tickets','ticket_scans','payments','payout_requests','staff_accounts','event_staff_assignments','organizers','profiles'] loop
 execute format('create trigger org04_gate before insert or update or delete on public.%I for each statement execute function org04.gate()',t);
 end loop;
end $$;
create function org04.bump() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 new.authorization_version:=old.authorization_version+1;
 new.authorization_changed_at:=clock_timestamp();
 update org04.bindings set revoked_at=new.authorization_changed_at where staff=old.id and revoked_at is null;
 insert into org04.decisions(actor,kind,target,detail) values(org04.actor(),'authorization',old.id,new.authorization_version::text);
 return new;
end $$;
create trigger org04_version before update of is_active,user_id,organizer_id,authorization_version on public.staff_accounts
 for each row execute function org04.bump();
create function org04.invalidate() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if tg_table_name='event_staff_assignments' then
 update public.staff_accounts set authorization_version=authorization_version where id in (old.staff_id,new.staff_id);
 elsif tg_table_name='profiles' then
 update public.staff_accounts set authorization_version=authorization_version where user_id=old.id;
 else
 update public.staff_accounts set authorization_version=authorization_version where organizer_id=old.id;
 end if;
 return null;
end $$;
create trigger org04_assignment after insert or delete or update on public.event_staff_assignments for each row execute function org04.invalidate();
create trigger org04_profile after update of is_active,role on public.profiles for each row execute function org04.invalidate();
create trigger org04_org after update of is_suspended,is_approved,user_id on public.organizers for each row execute function org04.invalidate();

create function org04.session_id(recent boolean default false) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare sid0 uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if org04.actor() is null or auth.role() is distinct from 'authenticated' or not exists(
 select from auth.sessions s where s.id=sid0 and s.user_id=org04.actor() and (s.not_after is null or s.not_after>clock_timestamp())
 and (not recent or s.created_at between clock_timestamp()-interval '5 minutes' and clock_timestamp()))
 or exists(select from org04.signed_out where sid=sid0) then raise insufficient_privilege; end if;
 return sid0;
end $$;

create function public.set_staff_active(p_staff uuid,p_active boolean,p_version bigint,p_request uuid) returns jsonb
 language plpgsql security definer set search_path=pg_catalog as $$
declare a public.staff_accounts; prior org04.receipts; fp bytea; result jsonb;
begin
 perform pg_advisory_xact_lock(406017); perform org04.session_id();
 select s.* into a from public.staff_accounts s join public.organizers o on o.id=s.organizer_id
 join public.profiles p on p.id=o.user_id where s.id=p_staff and o.user_id=org04.actor()
 and p.role='organizer' and p.is_active and o.is_approved and not o.is_suspended and s.user_id<>p.id for update of s;
 if not found or p_active is null or p_request is null then raise insufficient_privilege; end if;
 fp:=sha256(convert_to(jsonb_build_array(p_staff,p_version,p_active)::text,'UTF8'));
 select * into prior from org04.receipts where org=a.organizer_id and request_id=p_request;
 if found then
  if prior.action<>'status' or prior.actor<>org04.actor() or prior.fingerprint<>fp then raise serialization_failure; end if;
  return prior.result;
 end if;
 if a.authorization_version is distinct from p_version or a.is_active=p_active then raise serialization_failure; end if;
 if p_active and (not exists(select from public.profiles where id=a.user_id and role='staff' and is_active)
 or exists(select from public.event_staff_assignments where staff_id=a.id)) then raise insufficient_privilege; end if;

 update public.staff_accounts set is_active=p_active where id=a.id returning * into a;
 insert into org04.decisions(actor,kind,target,detail) values(org04.actor(),'staff_status',a.id,p_active::text);
 result:=jsonb_build_object('request_id',p_request,'id',a.id,'is_active',a.is_active,'name',a.name,'created_at',a.created_at,'authorization_version',a.authorization_version);
 insert into org04.receipts(org,request_id,actor,action,fingerprint,result)
 values(a.organizer_id,p_request,org04.actor(),'status',fp,result);
 return result;
end $$;

-- Only this private bridge and session_id consult Auth. No session identifier parameter.
create function org04.session_deadline(changed timestamptz) returns timestamptz
 language sql security definer set search_path=pg_catalog as $$
 select least(created_at+interval '15 minutes',not_after) from auth.sessions
 where id=org04.session_id(true) and user_id=org04.actor() and (changed is null or created_at>changed)
$$;
-- Only gateway-verified, recently refreshed JWTs may renew a live lease.
create function org04.session_iat() returns bigint language sql stable security definer set search_path=pg_catalog
 as $$select coalesce((auth.jwt()->>'iat')::bigint,0)$$;
create function org04.renew_deadline(changed timestamptz) returns timestamptz
 language sql security definer set search_path=pg_catalog as $$
 select least(clock_timestamp()+interval '15 minutes',not_after,created_at+interval '8 hours',
              to_timestamp((auth.jwt()->>'exp')::bigint))
 from auth.sessions where id=org04.session_id() and user_id=auth.uid()
 and (changed is null or created_at>changed)
 and to_timestamp(org04.session_iat()) between clock_timestamp()-interval '2 minutes' and clock_timestamp()
 and (auth.jwt()->>'exp')::bigint>extract(epoch from clock_timestamp())
$$;
create function public.issue_scan_binding(p_staff uuid,p_event uuid) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare a public.staff_accounts; b org04.bindings; s uuid; deadline timestamptz;
begin
 perform pg_advisory_xact_lock(406017); s:=org04.session_id();
 select sa.* into a from public.staff_accounts sa join public.events e on e.organizer_id=sa.organizer_id
 join public.event_staff_assignments x on x.event_id=e.id and x.staff_id=sa.id
 where sa.id=p_staff and sa.user_id=org04.actor() and sa.is_active and e.id=p_event and public.df07_can_scan_event(e.id)
 and e.status='published' and e.end_at>clock_timestamp();
 if not found then raise insufficient_privilege; end if;
 select * into b from org04.bindings where sid=s and staff=a.id;
 if not found then
 deadline:=org04.session_deadline(a.authorization_changed_at);
 if deadline is null or deadline<=clock_timestamp() then raise insufficient_privilege;end if;
 insert into org04.bindings(sid,staff,actor,version,until_at,last_iat) values(s,a.id,org04.actor(),a.authorization_version,deadline,org04.session_iat()) returning * into b;
 elsif b.last_iat>org04.session_iat() or b.revoked_at is not null or b.actor<>org04.actor() or b.version<>a.authorization_version or b.until_at<=clock_timestamp() then
 raise insufficient_privilege;
 end if;
 return jsonb_build_object('binding',b.binding,'version',b.version,'org',a.organizer_id,'until',b.until_at);
end $$;
create function public.renew_scan_binding(p_staff uuid,p_event uuid,p_binding uuid,p_version bigint)
 returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare s uuid; b org04.bindings; deadline timestamptz; issued bigint;
begin
 perform pg_advisory_xact_lock(406017);
 s:=org04.session_id(); issued:=org04.session_iat();
 select * into b from org04.bindings where sid=s and staff=p_staff and binding=p_binding
 and actor=org04.actor() and version=p_version and revoked_at is null and until_at>clock_timestamp() for update;
 if not found or issued<=b.last_iat or b.until_at>clock_timestamp()+interval '6 minutes' then raise insufficient_privilege;end if;
 -- Recheck all session, staff, assignment and event predicates after waiting for writers.
 perform public.issue_scan_binding(p_staff,p_event);
 select org04.renew_deadline(authorization_changed_at) into deadline from public.staff_accounts where id=p_staff;
 if deadline is null or deadline<=b.until_at then raise insufficient_privilege;end if;
 update org04.bindings set last_iat=issued,until_at=deadline where sid=s and staff=p_staff
 and revoked_at is null and until_at>clock_timestamp() and last_iat<issued;
 if not found then raise insufficient_privilege;end if;
 insert into org04.decisions(actor,kind,target) values(org04.actor(),'scan_renewed',p_staff);
 return public.issue_scan_binding(p_staff,p_event);
end $$;
create function public.revoke_scan_binding() returns void language plpgsql security definer set search_path=pg_catalog as $$
declare s uuid;
begin
 perform pg_advisory_xact_lock(406017); s:=org04.session_id();
 insert into org04.signed_out values(s) on conflict do nothing;
 update org04.bindings set revoked_at=clock_timestamp() where sid=s;
 insert into org04.decisions(actor,kind,target) values(org04.actor(),'logout',org04.actor());
end $$;
create function public.scan_online(p_binding uuid,p_version bigint,p_event uuid,p_request uuid,p_qr text default null,p_ticket uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare b org04.bindings; q text:=p_qr; s uuid; scope_id uuid; prior org04.receipts; fp bytea; result jsonb;
begin
 perform pg_advisory_xact_lock(406017); s:=org04.session_id();
 select x.* into b from org04.bindings x join public.staff_accounts a on a.id=x.staff
 join public.event_staff_assignments l on l.staff_id=a.id join public.events e on e.id=l.event_id and e.organizer_id=a.organizer_id
 where x.sid=s and x.last_iat<=org04.session_iat() and x.binding=p_binding and x.actor=org04.actor() and a.user_id=x.actor and x.revoked_at is null
 and x.until_at>clock_timestamp() and x.version=p_version and a.authorization_version=x.version
 and e.id=p_event and e.status='published' and e.end_at>clock_timestamp() and public.df07_can_scan_event(e.id);
 if not found then raise insufficient_privilege; end if;
 if p_request is null or (p_ticket is null)=(p_qr is null) then raise invalid_parameter_value; end if;
 if p_ticket is not null then select qr_code into strict q from public.tickets where id=p_ticket and event_id=p_event; end if;
 if q is null or length(q) not between 1 and 512 then raise invalid_parameter_value; end if;
 select organizer_id into strict scope_id from public.staff_accounts where id=b.staff;
 fp:=sha256(convert_to(jsonb_build_array(b.staff,p_event,p_version,q,p_ticket)::text,'UTF8'));
 select * into prior from org04.receipts where org=scope_id and request_id=p_request;
 if found then
  if prior.action<>'scan' or prior.actor<>org04.actor() or prior.fingerprint<>fp then raise serialization_failure;end if;
  return prior.result;
 end if;
 perform 1 from public.tickets where event_id=p_event and qr_code=q for update;
 if b.until_at<=clock_timestamp() or not exists(select from public.events where id=p_event and end_at>clock_timestamp())
 then raise insufficient_privilege; end if;
 perform org04.session_id();
 result:=public.validate_ticket_scan(q,p_event,org04.actor(),'Scan');
 insert into org04.receipts(org,request_id,actor,action,fingerprint,result)
 values(scope_id,p_request,org04.actor(),'scan',fp,jsonb_build_object('status',result->'status','ticket_id',result->'ticket_id'));
 return result;

end $$;
create function public.scan_list(p_staff uuid,p_event uuid,p_history boolean,p_search text default '') returns jsonb
 language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform public.issue_scan_binding(p_staff,p_event);
 if p_history then
 return (select coalesce(jsonb_agg(d),'[]') from (select s.id,s.ticket_id as "ticketId",s.status,s.scanned_at as "scannedAt",p.name as "attendeeName",tt.name as "ticketType" from public.ticket_scans s left join public.tickets t on t.id=s.ticket_id and t.event_id=s.event_id left join public.profiles p on p.id=t.user_id left join public.ticket_types tt on tt.id=t.ticket_type_id where s.event_id=p_event order by s.scanned_at desc limit 200)d);
 end if;
 return (select coalesce(jsonb_agg(d),'[]') from (select t.id,t.id as "ticketId",p.name,'' as email,tt.name as "ticketType",case when t.status='used' then 'checked_in' else 'pending' end as status from public.tickets t join public.profiles p on p.id=t.user_id join public.ticket_types tt on tt.id=t.ticket_type_id and tt.event_id=t.event_id where t.event_id=p_event and t.status in ('valid','used') and position(lower(left(p_search,80)) in lower(p.name))>0 order by t.id limit 100)d);
end $$;
revoke execute on function public.validate_ticket_scan(text,uuid,uuid,text) from public,anon,authenticated,service_role;
revoke insert,update,delete on public.tickets,public.ticket_scans,public.payments,public.ticket_types,public.payout_requests,public.staff_accounts from public,anon,authenticated;
revoke select on public.payout_requests from public,anon,authenticated;
revoke update on public.event_staff_assignments from public,anon,authenticated;
revoke truncate,references,trigger on all tables in schema public from public,anon,authenticated;
create policy org04_ticket_projection on public.tickets as restrictive for select to authenticated using
 (user_id=auth.uid() or exists(select from public.events e join public.organizers o on e.organizer_id=o.id join public.profiles p on p.id=o.user_id where e.id=tickets.event_id and p.id=auth.uid() and p.is_active and p.role='organizer' and not o.is_suspended));
create policy org04_scan_projection on public.ticket_scans as restrictive for select to authenticated using
 (exists(select from public.events e join public.organizers o on e.organizer_id=o.id where e.id=ticket_scans.event_id and o.user_id=auth.uid()));
do $$ declare f regprocedure; begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname in ('scan_online','scan_list','set_staff_active','issue_scan_binding','renew_scan_binding','revoke_scan_binding') loop
 execute format('revoke all on function %s from public,anon,service_role',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
revoke all on all tables in schema org04 from public,anon,authenticated,service_role;
revoke execute on all functions in schema org04 from public,anon,authenticated,service_role;
-- Transaction continues in the next file.

do $gate$
begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'qkmfnrwqjmecpkgbjfjk-v4'
 then raise exception 'ORG04 non autorisé'; end if;
end $gate$;
set local lock_timeout='3s';
set local statement_timeout='20s';
create table org04.notices(digest text primary key,payload jsonb not null,reference text not null, ticket uuid not null,
 outcome text not null,seen_at timestamptz not null default clock_timestamp());
create table org04.terminals(ticket uuid primary key,reference text unique not null,result text not null,
 amount integer not null,at_time timestamptz not null default clock_timestamp());
create table org04.exceptions(ticket uuid not null,reason text not null,opened timestamptz default clock_timestamp(),
 primary key(ticket,reason));
create table org04.free_requests(intent uuid primary key, ticket uuid unique not null);
create table org04.expiry_config(singleton boolean primary key check(singleton),age_minutes integer not null check(age_minutes>0));
-- Empty configuration suspends all automatic expiry.
create function public.expire_verified() returns integer language plpgsql security definer set search_path=pg_catalog as $$
declare age0 integer;n int;
begin
 if not pg_try_advisory_xact_lock(406017) then return 0; end if;
 select age_minutes into age0 from org04.expiry_config;
 if not found then raise exception 'expiry disabled'; end if;
 with eligible as (select t.id from public.tickets t where t.status='pending' and t.total_price>0
 and t.created_at<clock_timestamp()-make_interval(mins=>age0)
 and t.reservation_id is null and t.payment_ref is null
 and not exists(select from public.payments p where p.ticket_id=t.id)
 and not exists(select from org04.exceptions x where x.ticket=t.id)
 and not exists(select from org04.terminals x where x.ticket=t.id)
 and exists(select from org04.decisions d where d.target=t.id and d.kind='absence_verified')
 order by t.id limit 100 for update skip locked),
 changed as (update public.tickets set status='cancelled' where id in(select id from eligible) and status='pending' returning id)
 insert into org04.decisions(kind,target) select 'expired_unpaid',id from changed;
 get diagnostics n=row_count;return n;
end $$;

create function public.checkout_once(p_user_id uuid,p_event_id uuid,p_ticket_type_id uuid,p_quantity int,p_reservation_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare a record;
begin
 perform pg_advisory_xact_lock(406017);
 if not exists(select from public.events e join public.organizers o on o.id=e.organizer_id join public.ticket_types tt on tt.event_id=e.id
 where e.id=p_event_id and e.status='published' and e.end_at>clock_timestamp() and o.is_approved and not o.is_suspended and tt.id=p_ticket_type_id and tt.is_active and tt.price>0) then raise insufficient_privilege; end if;
 select * into strict a from public.df07_begin_checkout(p_user_id,p_event_id,p_ticket_type_id,p_quantity,p_reservation_id);
 if exists(select from org04.exceptions where ticket=a.ticket_id) then raise exception 'review required'; end if;
 return to_jsonb(a);
end $$;
create function public.link_once(p_ticket_id uuid,p_reservation_id uuid,p_reference text,p_checkout_url text,p_amount int) returns text
language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(406017);
 if exists(select from public.payments p join public.tickets t on t.id=p.ticket_id where t.id=p_ticket_id and
 t.reservation_id=p_reservation_id and p.genius_reference=p_reference and t.payment_ref=p_reference and p.amount=p_amount) then return 'linked'; end if;
 if exists(select from org04.exceptions where ticket=p_ticket_id) then raise exception 'review required';end if;
 return public.df07_link_checkout(p_ticket_id,p_reservation_id,p_reference,p_checkout_url,p_amount);
end $$;

create function public.accept_verified_notification(p_digest text,p_reference text,p_ticket uuid,p_reservation uuid,p_buyer uuid,p_event uuid,
 p_amount integer,p_currency text,p_result text) returns text language plpgsql security definer set search_path=pg_catalog as $$
declare payload0 jsonb:=jsonb_build_array(p_reference,p_ticket,p_reservation,p_buyer,p_event,p_amount,p_currency,p_result);
begin
 if p_digest is null or p_digest!~'^[0-9a-f]{64}$' or nullif(btrim(p_reference),'') is null or length(p_reference)>255
 or p_ticket is null or p_reservation is null or p_buyer is null or p_event is null or p_amount is null or p_amount<=0
 or p_currency is distinct from 'XOF' or p_result is null or p_result not in ('success','failed','cancelled','refunded')
 then raise invalid_parameter_value;end if;
 perform pg_advisory_xact_lock(406017);
 insert into org04.notices(digest,payload,reference,ticket,outcome)
 values(p_digest,payload0,p_reference,p_ticket,'received') on conflict do nothing;
 if not found and not exists(select from org04.notices where digest=p_digest and payload=payload0)
 then raise serialization_failure;end if;
 return 'accepted';
end $$;
revoke all on function public.accept_verified_notification(text,text,uuid,uuid,uuid,uuid,integer,text,text) from public,anon,authenticated,service_role;
create function public.settle_once(p_digest text,p_reference text,p_ticket uuid,p_reservation uuid,p_buyer uuid,p_event uuid,
 p_amount integer,p_currency text,p_result text) returns text language plpgsql security definer set search_path=pg_catalog as $$
declare t public.tickets; p public.payments; r org04.terminals; response text; reason text; prior org04.notices;
 payload0 jsonb:=jsonb_build_array(p_reference,p_ticket,p_reservation,p_buyer,p_event,p_amount,p_currency,p_result);
begin
 perform pg_advisory_xact_lock(406017);
 if p_digest is null or p_digest!~'^[0-9a-f]{64}$' or nullif(btrim(p_reference),'') is null or p_ticket is null
 or p_result is null or p_result not in ('success','failed','cancelled','refunded') then raise invalid_parameter_value;end if;
 select * into prior from org04.notices where digest=p_digest;
 if not found then raise insufficient_privilege;end if;
 if found then
  if prior.payload<>payload0 then raise serialization_failure;end if;
  if prior.outcome not in ('received','await_link') then return prior.outcome;end if;
 end if;
 select * into t from public.tickets where id=p_ticket for update;
 select * into p from public.payments where ticket_id=p_ticket for update;
 select * into r from org04.terminals where ticket=p_ticket;
 if p.id is null or t.id is null or p_amount is distinct from p.amount or p_currency is distinct from 'XOF'
 or p_buyer is distinct from t.user_id or p.user_id is distinct from p_buyer or p_event is distinct from t.event_id
 or p_reservation is null or t.reservation_id is distinct from p_reservation or p.transaction_ref is distinct from p_reservation::text
 or (p.genius_reference is not null and p.genius_reference<>p_reference)
 or (t.payment_ref is not null and t.payment_ref<>p_reference) then reason:='mismatch';
 elsif p.genius_reference is null or t.payment_ref is null then
 if t.status='pending' and p.status='pending' and p_result in ('success','failed') then response:='await_link';
 else reason:='unlinked';end if;
 elsif r.ticket is not null then
 if r.reference=p_reference and r.result=p_result and r.amount=p_amount then response:='duplicate'; else reason:='contradiction';end if;
 elsif p_result not in ('success','failed') or t.status<>'pending' or p.status<>'pending'
 or exists(select from org04.exceptions where ticket=t.id)
 or not exists(select from public.events e join public.ticket_types tt on tt.event_id=e.id
 join public.organizers o on o.id=e.organizer_id where e.id=t.event_id and e.end_at>clock_timestamp()
 and e.status='published' and tt.id=t.ticket_type_id and tt.is_active and tt.stock_remaining>=t.quantity
 and o.is_approved and not o.is_suspended) then reason:='manual';
 else
 begin
 perform public.df07_reconcile_signed_payment(p_reservation,p_ticket,p_buyer,p_event,p_reference,'payment.'||p_result,p_amount,p_currency,'{}'::jsonb);
 insert into org04.terminals values(p_ticket,p_reference,p_result,p_amount,clock_timestamp());
 response:=p_result;
 exception when unique_violation or invalid_parameter_value or check_violation then reason:='conflict'; end;
 end if;
 if reason is not null then
 insert into org04.exceptions(ticket,reason) values(p_ticket,reason) on conflict do nothing;
 response:='review';
 end if;
 update org04.notices set outcome=response where digest=p_digest;
 insert into org04.decisions(kind,target,detail) values('payment',p_ticket,response);
 return response;
end $$;

create function public.free_once(p_event_id uuid,p_ticket_type_id uuid,p_quantity int,p_intent uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare t public.tickets;z record;
begin
 perform pg_advisory_xact_lock(406017); perform org04.session_id();
 if p_intent is null or not exists(select from public.profiles where id=org04.actor() and is_active) then raise insufficient_privilege;end if;
 select x.* into t from org04.free_requests f join public.tickets x on x.id=f.ticket where intent=p_intent;
 if found then
 if t.user_id is distinct from org04.actor() or t.event_id is distinct from p_event_id or t.ticket_type_id is distinct from p_ticket_type_id
 or t.quantity is distinct from p_quantity or t.status not in ('valid','used') then raise insufficient_privilege;end if;
 return jsonb_build_object('out_ticket_id',t.id,'out_ticket_number',t.ticket_number,'out_qr_code',t.qr_code);
 end if;
 if not exists(select from public.events e join public.organizers o on o.id=e.organizer_id where e.id=p_event_id and e.end_at>clock_timestamp() and o.is_approved and not o.is_suspended) then raise insufficient_privilege;end if;
 select * into strict z from org04.issue_free(p_event_id,p_ticket_type_id,p_quantity);
 insert into org04.free_requests values(p_intent,z.out_ticket_id);
 return to_jsonb(z);
end $$;
-- FIN01 freezes every transition, including rejection.
create function public.review_pending(p_request uuid,p_action text) returns boolean language plpgsql security invoker set search_path=pg_catalog as $$
begin raise insufficient_privilege;end $$;
create function public.payout_closed() returns trigger language plpgsql set search_path=pg_catalog as $$
begin raise exception 'payouts suspended' using errcode='42501';end $$;
create trigger org04_payout_stop before insert or update or delete or truncate on public.payout_requests for each statement execute function public.payout_closed();
revoke insert,update,delete on public.payout_requests from service_role;
do $$ declare f record;begin
 for f in select oid::regprocedure as sig,proname as n from pg_proc where pronamespace='public'::regnamespace and proname in
 ('free_once','checkout_once','link_once','settle_once','expire_verified','review_pending','expire_stale_pending_tickets',
 'df07_begin_checkout','df07_reserve_paid_ticket','df07_settle_payment','df07_reconcile_signed_payment','df07_link_checkout') loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f.sig);
 if f.n='free_once' then execute format('grant execute on function %s to authenticated',f.sig);
 elsif f.n in ('checkout_once','link_once','expire_verified') then execute format('grant execute on function %s to service_role',f.sig); end if;
 end loop;
end $$;
revoke all on all tables in schema org04 from public,anon,authenticated,service_role;
-- Transaction continues in the next file.

do $gate$
begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'qkmfnrwqjmecpkgbjfjk-v4'
 then raise exception 'ORG04 non autorisé'; end if;
end $gate$;
set local lock_timeout='3s';
set local statement_timeout='20s';
-- Only a separately provisioned webhook gateway may submit verified decisions.
create role looga_payment_caller nologin noinherit nobypassrls;
grant usage on schema public to looga_payment_caller;
create role looga_inbox_executor nologin noinherit nobypassrls;
grant usage on schema public to looga_inbox_executor;
grant execute on function public.accept_verified_notification(text,text,uuid,uuid,uuid,uuid,integer,text,text) to looga_inbox_executor;
-- No assignment to a connected role before separate integration approval.
create role looga_denial_writer nologin noinherit nobypassrls;
grant usage on schema org04 to looga_denial_writer;
create function org04.record_denial(o uuid,r uuid,a uuid,t uuid,op text,why text)
returns text language plpgsql security definer set search_path=pg_catalog as $$
declare fp bytea:=sha256(convert_to(jsonb_build_array(t,op,why)::text,'UTF8'));
begin
 if op is null or op not in ('activate','deactivate','scan_access') or why is null or why not in ('forbidden','stale','expired')
 or not exists(select from public.staff_accounts where organizer_id=o and id=t)
 or not exists(select from public.profiles where id=a) then raise insufficient_privilege;end if;
 perform pg_advisory_xact_lock(406017);
 insert into org04.receipts(org,request_id,actor,action,fingerprint,result)
 values(o,r,a,'denied',fp,jsonb_build_object('target',t,'operation',op,'reason',why)) on conflict do nothing;
 if found then return 'inserted'; end if;
 if exists(select from org04.receipts where org=o and request_id=r and actor=a and action='denied' and fingerprint=fp)
 then return 'duplicate';end if;
 raise serialization_failure;
end $$;
revoke all on function org04.record_denial(uuid,uuid,uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function org04.record_denial(uuid,uuid,uuid,uuid,text,text) to looga_denial_writer;
-- Only the signed gateway role, never an end user. No rights to read payment rows.
do $$ declare rel text;
begin
 foreach rel in array array['receipts','bindings','signed_out','notices','terminals','exceptions','free_requests','decisions','expiry_config'] loop
 execute format('alter table org04.%I enable row level security',rel);
 execute format('alter table org04.%I force row level security',rel);
 end loop;
end $$;
revoke execute on function public.settle_once(text,text,uuid,uuid,uuid,uuid,integer,text,text) from service_role;
grant execute on function public.settle_once(text,text,uuid,uuid,uuid,uuid,integer,text,text) to looga_payment_caller;
revoke insert,update,delete,truncate on public.tickets,public.ticket_scans,public.payments from service_role;
revoke truncate,references,trigger on public.tickets,public.ticket_scans,public.ticket_types,public.payments,public.payout_requests from service_role;
-- Avoid new capacity changes silently erasing existing holds.
create function org04.capacity_guard() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if new.event_id is distinct from old.event_id or new.id is distinct from old.id then raise check_violation;end if;
 if exists(select from public.tickets where ticket_type_id=old.id and status='pending') and
   (new.price<>old.price or not new.is_active or new.stock_total<>old.stock_total) then raise check_violation;end if;
 if new.stock_total<>old.stock_total then
  if new.stock_remaining<>old.stock_remaining then raise check_violation;end if;
  new.stock_remaining:=old.stock_remaining+new.stock_total-old.stock_total;
 end if;
 return new;
end $$;
create trigger org04_capacity before update of stock_total,is_active,price,event_id,id on public.ticket_types for each row execute function org04.capacity_guard();
revoke all on function org04.capacity_guard() from public,authenticated,anon,service_role;
create function public.payment_cases(p_ticket uuid default null) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform org04.session_id();
 if org04.assurance() is distinct from 'aal2' or not exists(select from public.profiles where id=org04.actor() and is_active and role in ('admin','super_admin')) then raise insufficient_privilege;end if;
 if p_ticket is not null then
  if not exists(select from org04.exceptions where ticket=p_ticket) then raise insufficient_privilege;end if;
  insert into org04.decisions(actor,kind,target) values(org04.actor(),'review_opened',p_ticket);
 end if;
 return (select coalesce(jsonb_agg(x),'[]') from (select ticket,reason,opened from org04.exceptions where p_ticket is null or ticket=p_ticket order by opened desc limit 100)x);
end $$;
revoke all on function public.payment_cases(uuid) from public,anon,service_role;
grant execute on function public.payment_cases(uuid) to authenticated;
-- Explicit column grants survive table-level revocation.
do $$ declare r record; begin
 for r in select table_name,string_agg(quote_ident(column_name),',') cols from information_schema.columns
 where table_schema='public' and table_name in ('tickets','ticket_scans','payments','ticket_types','payout_requests','staff_accounts','profiles','organizers','events','event_staff_assignments','admin_actions','journal')
 group by table_name loop
 execute format('revoke references (%s) on public.%I from public,anon,authenticated',r.cols,r.table_name);
 if r.table_name in ('tickets','ticket_scans','payments','payout_requests','staff_accounts') then
 execute format('revoke insert (%s),update (%s) on public.%I from public,anon,authenticated',r.cols,r.cols,r.table_name);
 end if;
 if r.table_name in ('tickets','ticket_scans','payments','payout_requests') then
 execute format('revoke insert (%s),update (%s) on public.%I from service_role',r.cols,r.cols,r.table_name);
 end if;
 end loop;
end $$;
do $$ declare f regprocedure;begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and prorettype='trigger'::regtype
 and proname in ('fn_log_event_create','fn_log_organizer_register','fn_log_ticket_purchase','fn_log_user_register','handle_new_user','log_ticket_journal','prevent_profile_privilege_change','set_updated_at','df07_sync_event_times','cv10_reject_after_end','payout_closed')
 loop execute format('revoke execute on function %s from public,anon,authenticated',f);end loop;
end $$;
-- Transaction continues in the next file.

-- Apply only inside the same transaction as 01 to 03.
do $$begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'qkmfnrwqjmecpkgbjfjk-v4'
 or current_user<>'postgres' then raise insufficient_privilege; end if;
end $$;
-- Legacy clients lack an intent. A stable basket key prevents blind retry issuance.
alter function public.create_free_ticket(uuid,uuid,integer) set schema org04;
alter function org04.create_free_ticket(uuid,uuid,integer) rename to issue_free;
alter function org04.issue_free(uuid,uuid,integer) security invoker;
alter function org04.issue_free(uuid,uuid,integer) set search_path=pg_catalog;
create function public.create_free_ticket(p_event_id uuid,p_ticket_type_id uuid,p_quantity integer default 1,
 out out_ticket_id uuid,out out_ticket_number text,out out_qr_code text)
 returns record language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb; intent uuid;
begin
 intent:=substr(encode(sha256(convert_to(jsonb_build_array('legacy',org04.actor(),org04.session_id(),
  p_event_id,p_ticket_type_id,p_quantity)::text,'UTF8')),'hex'),1,32)::uuid;
 result:=public.free_once(p_event_id,p_ticket_type_id,p_quantity,intent);
 out_ticket_id:=(result->>'out_ticket_id')::uuid;
 out_ticket_number:=result->>'out_ticket_number';
 out_qr_code:=result->>'out_qr_code';
end $$;
revoke all on function public.create_free_ticket(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.create_free_ticket(uuid,uuid,integer) to authenticated;
do $$begin
 if has_function_privilege('service_role','org04.issue_free(uuid,uuid,integer)','execute') then
  grant execute on function public.create_free_ticket(uuid,uuid,integer) to service_role;
 end if;
end $$;
revoke all on function org04.issue_free(uuid,uuid,integer) from public,anon,authenticated,service_role;
-- No elevated gateway can settle a paid ticket without the corresponding receipt.
create function org04.require_receipt() returns trigger language plpgsql security definer set search_path=pg_catalog as $$
begin
 if not exists(select from org04.terminals r join org04.notices n on n.ticket=r.ticket and n.reference=r.reference
 where r.ticket=new.id and r.reference=new.payment_ref and r.result='success' and n.outcome='success')
 then raise check_violation;end if;
 return null;
end $$;
revoke all on function org04.require_receipt() from public,anon,authenticated,service_role;
create constraint trigger org04_terminal after insert or update of status on public.tickets deferrable initially deferred
 for each row when (new.total_price>0 and new.status='valid') execute function org04.require_receipt();


-- The two existing PL/pgSQL bodies use auth.uid() by name at runtime.
-- Bind only the reviewed definitions to the private actor accessor.
do $$declare f regprocedure; src text;
begin
 foreach f in array array['org04.issue_free(uuid,uuid,integer)'::regprocedure,
  'public.validate_ticket_scan(text,uuid,uuid,text)'::regprocedure] loop
  src:=pg_get_functiondef(f);
  if position('auth.uid()' in src)=0 then raise exception 'Auth dependency drift';end if;
  execute replace(src,'auth.uid()','org04.actor()');
 end loop;
end $$;
-- PG17 requires SET membership and schema CREATE for ALTER FUNCTION OWNER.
-- A restricted deployer gets these only within this transaction.
set local createrole_self_grant='set, inherit';
create role org04_status_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_status_owner;
grant execute on function org04.actor(),org04.session_id(boolean) to org04_status_owner;
grant select on public.staff_accounts to org04_status_owner;
create policy org04_status_read on public.staff_accounts for select to org04_status_owner using (true);
grant select on public.profiles to org04_status_owner;
create policy org04_status_read on public.profiles for select to org04_status_owner using (true);
grant select on public.organizers to org04_status_owner;
create policy org04_status_read on public.organizers for select to org04_status_owner using (true);
grant select on public.event_staff_assignments to org04_status_owner;
create policy org04_status_read on public.event_staff_assignments for select to org04_status_owner using (true);
grant select on org04.receipts to org04_status_owner;
create policy org04_status_read on org04.receipts for select to org04_status_owner using (true);
grant select on org04.decisions to org04_status_owner;
create policy org04_status_read on org04.decisions for select to org04_status_owner using (true);
grant select on org04.bindings to org04_status_owner;
create policy org04_status_read on org04.bindings for select to org04_status_owner using (true);
grant insert on org04.receipts to org04_status_owner;
create policy org04_status_insert on org04.receipts for insert to org04_status_owner with check (action='status');
grant insert on org04.decisions to org04_status_owner;
create policy org04_status_insert on org04.decisions for insert to org04_status_owner with check (true);
grant update(is_active,authorization_version) on public.staff_accounts to org04_status_owner;
create policy org04_status_update on public.staff_accounts for update to org04_status_owner using (true) with check (true);
grant update(revoked_at) on org04.bindings to org04_status_owner;
create policy org04_status_update on org04.bindings for update to org04_status_owner using (true) with check (revoked_at is not null);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='set_staff_active' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_status_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='org04'::regnamespace and proname='bump' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_status_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='org04'::regnamespace and proname='invalidate' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_status_owner',f);
end $$;

create role org04_scan_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_scan_owner;
grant execute on function org04.actor(),org04.session_id(boolean) to org04_scan_owner;
grant execute on function public.df07_can_scan_event(uuid) to org04_scan_owner;
grant execute on function public.issue_scan_binding(uuid,uuid) to org04_scan_owner;
grant select on public.tickets to org04_scan_owner;
create policy org04_scan_read on public.tickets for select to org04_scan_owner using (true);
grant select on public.events to org04_scan_owner;
create policy org04_scan_read on public.events for select to org04_scan_owner using (true);
grant select on public.event_staff_assignments to org04_scan_owner;
create policy org04_scan_read on public.event_staff_assignments for select to org04_scan_owner using (true);
grant select on public.staff_accounts to org04_scan_owner;
create policy org04_scan_read on public.staff_accounts for select to org04_scan_owner using (true);
grant select on public.ticket_scans to org04_scan_owner;
create policy org04_scan_read on public.ticket_scans for select to org04_scan_owner using (true);
grant select on public.profiles to org04_scan_owner;
create policy org04_scan_read on public.profiles for select to org04_scan_owner using (true);
grant select on public.ticket_types to org04_scan_owner;
create policy org04_scan_read on public.ticket_types for select to org04_scan_owner using (true);
grant select on public.organizers to org04_scan_owner;
create policy org04_scan_read on public.organizers for select to org04_scan_owner using (true);
grant select on org04.bindings to org04_scan_owner;
create policy org04_scan_read on org04.bindings for select to org04_scan_owner using (true);
grant select on org04.receipts to org04_scan_owner;
create policy org04_scan_read on org04.receipts for select to org04_scan_owner using (true);
grant insert on org04.receipts to org04_scan_owner;
create policy org04_scan_insert on org04.receipts for insert to org04_scan_owner with check (action='scan');
grant insert on public.ticket_scans to org04_scan_owner;
create policy org04_scan_insert on public.ticket_scans for insert to org04_scan_owner with check (true);
grant update(status) on public.tickets to org04_scan_owner;
create policy org04_scan_update on public.tickets for update to org04_scan_owner using (true) with check (status='used');
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='scan_online' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_scan_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='scan_list' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_scan_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='validate_ticket_scan' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_scan_owner',f);
end $$;

create role org04_binding_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_binding_owner;
grant execute on function org04.actor(),org04.session_id(boolean) to org04_binding_owner;
grant execute on function public.df07_can_scan_event(uuid) to org04_binding_owner;
grant execute on function org04.session_deadline(timestamptz),org04.renew_deadline(timestamptz) to org04_binding_owner;
grant execute on function org04.session_iat() to org04_scan_owner,org04_binding_owner;
alter function public.renew_scan_binding(uuid,uuid,uuid,bigint) owner to org04_binding_owner;
grant select on public.staff_accounts to org04_binding_owner;
create policy org04_binding_read on public.staff_accounts for select to org04_binding_owner using (true);
grant select on public.events to org04_binding_owner;
create policy org04_binding_read on public.events for select to org04_binding_owner using (true);
grant select on public.event_staff_assignments to org04_binding_owner;
create policy org04_binding_read on public.event_staff_assignments for select to org04_binding_owner using (true);
grant select on org04.bindings to org04_binding_owner;
create policy org04_binding_read on org04.bindings for select to org04_binding_owner using (true);
grant select on org04.signed_out to org04_binding_owner;
create policy org04_binding_read on org04.signed_out for select to org04_binding_owner using (true);
grant insert on org04.bindings to org04_binding_owner;
create policy org04_binding_insert on org04.bindings for insert to org04_binding_owner with check (true);
grant insert on org04.signed_out to org04_binding_owner;
create policy org04_binding_insert on org04.signed_out for insert to org04_binding_owner with check (true);
grant insert on org04.decisions to org04_binding_owner;
create policy org04_binding_insert on org04.decisions for insert to org04_binding_owner with check (true);
grant update(revoked_at,until_at,last_iat) on org04.bindings to org04_binding_owner;
create policy org04_binding_update on org04.bindings for update to org04_binding_owner using (revoked_at is null) with check (revoked_at is not null or (actor=org04.actor() and sid=org04.session_id() and until_at<=clock_timestamp()+interval '15 minutes'));
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='issue_scan_binding' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_binding_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='revoke_scan_binding' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_binding_owner',f);
end $$;

create role org04_free_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_free_owner;
grant execute on function org04.actor(),org04.session_id(boolean) to org04_free_owner;
grant execute on function org04.issue_free(uuid,uuid,integer) to org04_free_owner;
grant select on public.tickets to org04_free_owner;
create policy org04_free_read on public.tickets for select to org04_free_owner using (true);
grant select on public.ticket_types to org04_free_owner;
create policy org04_free_read on public.ticket_types for select to org04_free_owner using (true);
grant select on public.events to org04_free_owner;
create policy org04_free_read on public.events for select to org04_free_owner using (true);
grant select on public.profiles to org04_free_owner;
create policy org04_free_read on public.profiles for select to org04_free_owner using (true);
grant select on public.organizers to org04_free_owner;
create policy org04_free_read on public.organizers for select to org04_free_owner using (true);
grant select on org04.free_requests to org04_free_owner;
create policy org04_free_read on org04.free_requests for select to org04_free_owner using (true);
grant insert on public.tickets to org04_free_owner;
create policy org04_free_insert on public.tickets for insert to org04_free_owner with check (total_price=0 and status='valid');
grant insert on org04.free_requests to org04_free_owner;
create policy org04_free_insert on org04.free_requests for insert to org04_free_owner with check (true);
grant update(stock_remaining) on public.ticket_types to org04_free_owner;
create policy org04_free_update on public.ticket_types for update to org04_free_owner using (true) with check (true);
grant update(status) on public.events to org04_free_owner;
create policy org04_free_update on public.events for update to org04_free_owner using (true) with check (false);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='free_once' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_free_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='create_free_ticket' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_free_owner',f);
end $$;

create role org04_checkout_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_checkout_owner;
grant select on public.payments to org04_checkout_owner;
create policy org04_checkout_read on public.payments for select to org04_checkout_owner using (true);
grant select on public.tickets to org04_checkout_owner;
create policy org04_checkout_read on public.tickets for select to org04_checkout_owner using (true);
grant select on public.events to org04_checkout_owner;
create policy org04_checkout_read on public.events for select to org04_checkout_owner using (true);
grant select on public.ticket_types to org04_checkout_owner;
create policy org04_checkout_read on public.ticket_types for select to org04_checkout_owner using (true);
grant select on public.organizers to org04_checkout_owner;
create policy org04_checkout_read on public.organizers for select to org04_checkout_owner using (true);
grant select on public.profiles to org04_checkout_owner;
create policy org04_checkout_read on public.profiles for select to org04_checkout_owner using (true);
grant select on org04.exceptions to org04_checkout_owner;
create policy org04_checkout_read on org04.exceptions for select to org04_checkout_owner using (true);
grant insert on public.tickets to org04_checkout_owner;
create policy org04_checkout_insert on public.tickets for insert to org04_checkout_owner with check (status='pending');
grant insert on public.payments to org04_checkout_owner;
create policy org04_checkout_insert on public.payments for insert to org04_checkout_owner with check (true);
grant update(genius_reference,checkout_url) on public.payments to org04_checkout_owner;
create policy org04_checkout_update on public.payments for update to org04_checkout_owner using (true) with check (status='pending');
grant update(payment_ref) on public.tickets to org04_checkout_owner;
create policy org04_checkout_update on public.tickets for update to org04_checkout_owner using (true) with check (status='pending');
grant update(status) on public.events to org04_checkout_owner;
create policy org04_checkout_update on public.events for update to org04_checkout_owner using (true) with check (false);
grant update(stock_remaining) on public.ticket_types to org04_checkout_owner;
create policy org04_checkout_update on public.ticket_types for update to org04_checkout_owner using (true) with check (false);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='checkout_once' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_checkout_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='link_once' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_checkout_owner',f);
end $$;

create role org04_payment_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_payment_owner;
grant select on public.tickets to org04_payment_owner;
create policy org04_payment_read on public.tickets for select to org04_payment_owner using (true);
grant select on public.payments to org04_payment_owner;
create policy org04_payment_read on public.payments for select to org04_payment_owner using (true);
grant select on public.events to org04_payment_owner;
create policy org04_payment_read on public.events for select to org04_payment_owner using (true);
grant select on public.ticket_types to org04_payment_owner;
create policy org04_payment_read on public.ticket_types for select to org04_payment_owner using (true);
grant select on public.organizers to org04_payment_owner;
create policy org04_payment_read on public.organizers for select to org04_payment_owner using (true);
grant select on org04.notices to org04_payment_owner;
create policy org04_payment_read on org04.notices for select to org04_payment_owner using (true);
grant select on org04.terminals to org04_payment_owner;
create policy org04_payment_read on org04.terminals for select to org04_payment_owner using (true);
grant select on org04.exceptions to org04_payment_owner;
create policy org04_payment_read on org04.exceptions for select to org04_payment_owner using (true);
grant insert on org04.terminals to org04_payment_owner;
create policy org04_payment_insert on org04.terminals for insert to org04_payment_owner with check (true);
grant insert on org04.exceptions to org04_payment_owner;
create policy org04_payment_insert on org04.exceptions for insert to org04_payment_owner with check (true);
grant insert on org04.decisions to org04_payment_owner;
create policy org04_payment_insert on org04.decisions for insert to org04_payment_owner with check (true);
grant insert on public.notifications to org04_payment_owner;
create policy org04_payment_insert on public.notifications for insert to org04_payment_owner with check (true);
grant update(outcome) on org04.notices to org04_payment_owner;
create policy org04_payment_update on org04.notices for update to org04_payment_owner using (true) with check (true);
grant update(payment_ref,status,purchased_at) on public.tickets to org04_payment_owner;
create policy org04_payment_update on public.tickets for update to org04_payment_owner using (true) with check (true);
grant update(status,confirmed_at,raw_webhook,genius_reference) on public.payments to org04_payment_owner;
create policy org04_payment_update on public.payments for update to org04_payment_owner using (true) with check (true);
grant update(stock_remaining) on public.ticket_types to org04_payment_owner;
create policy org04_payment_update on public.ticket_types for update to org04_payment_owner using (true) with check (true);
grant update(status) on public.events to org04_payment_owner;
create policy org04_payment_update on public.events for update to org04_payment_owner using (true) with check (true);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='settle_once' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_payment_owner',f);
end $$;
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='org04'::regnamespace and proname='require_receipt' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_payment_owner',f);
end $$;

create role org04_inbox_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_inbox_owner;
grant select on org04.notices to org04_inbox_owner;
create policy org04_inbox_read on org04.notices for select to org04_inbox_owner using (true);
grant insert on org04.notices to org04_inbox_owner;
create policy org04_inbox_insert on org04.notices for insert to org04_inbox_owner with check (outcome='received');
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='accept_verified_notification' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_inbox_owner',f);
end $$;

create role org04_denial_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_denial_owner;
grant select on public.profiles to org04_denial_owner;
create policy org04_denial_read on public.profiles for select to org04_denial_owner using (true);
grant select on public.staff_accounts to org04_denial_owner;
create policy org04_denial_read on public.staff_accounts for select to org04_denial_owner using (true);
grant select on org04.receipts to org04_denial_owner;
create policy org04_denial_read on org04.receipts for select to org04_denial_owner using (true);
grant insert on org04.receipts to org04_denial_owner;
create policy org04_denial_insert on org04.receipts for insert to org04_denial_owner with check (action='denied');
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='org04'::regnamespace and proname='record_denial' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_denial_owner',f);
end $$;

create role org04_expiry_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_expiry_owner;
grant select on public.tickets to org04_expiry_owner;
create policy org04_expiry_read on public.tickets for select to org04_expiry_owner using (true);
grant select on public.payments to org04_expiry_owner;
create policy org04_expiry_read on public.payments for select to org04_expiry_owner using (true);
grant select on org04.exceptions to org04_expiry_owner;
create policy org04_expiry_read on org04.exceptions for select to org04_expiry_owner using (true);
grant select on org04.terminals to org04_expiry_owner;
create policy org04_expiry_read on org04.terminals for select to org04_expiry_owner using (true);
grant select on org04.decisions to org04_expiry_owner;
create policy org04_expiry_read on org04.decisions for select to org04_expiry_owner using (true);
grant select on org04.expiry_config to org04_expiry_owner;
create policy org04_expiry_read on org04.expiry_config for select to org04_expiry_owner using (true);
grant insert on org04.decisions to org04_expiry_owner;
create policy org04_expiry_insert on org04.decisions for insert to org04_expiry_owner with check (true);
grant update(status) on public.tickets to org04_expiry_owner;
create policy org04_expiry_update on public.tickets for update to org04_expiry_owner using (true) with check (status='cancelled');
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='expire_verified' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_expiry_owner',f);
end $$;

create role org04_review_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_review_owner;
grant execute on function org04.assurance() to org04_review_owner;
grant execute on function org04.actor(),org04.session_id(boolean) to org04_review_owner;
grant select on public.profiles to org04_review_owner;
create policy org04_review_read on public.profiles for select to org04_review_owner using (true);
grant select on org04.exceptions to org04_review_owner;
create policy org04_review_read on org04.exceptions for select to org04_review_owner using (true);
grant insert on org04.decisions to org04_review_owner;
create policy org04_review_insert on org04.decisions for insert to org04_review_owner with check (true);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='public'::regnamespace and proname='payment_cases' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_review_owner',f);
end $$;

create role org04_capacity_owner nologin noinherit nobypassrls;
grant usage,create on schema public,org04 to org04_capacity_owner;
grant select on public.tickets to org04_capacity_owner;
create policy org04_capacity_read on public.tickets for select to org04_capacity_owner using (true);
do $$declare f regprocedure;begin
 select oid::regprocedure into strict f from pg_proc where pronamespace='org04'::regnamespace and proname='capacity_guard' and prosecdef;
 execute format('alter function %s set search_path=pg_catalog',f);
 execute format('alter function %s owner to org04_capacity_owner',f);
end $$;

-- Required only by preexisting PUBLIC RLS expressions. No additional row policy.
grant select(id,user_id) on public.staff_accounts to org04_checkout_owner,org04_payment_owner,org04_expiry_owner;
grant select(event_id,staff_id) on public.event_staff_assignments to org04_checkout_owner,org04_payment_owner,org04_expiry_owner;
grant select(id,organizer_id) on public.events to org04_expiry_owner;
grant select(id,user_id) on public.organizers to org04_expiry_owner;
-- Adapt only the five invoker functions with the known DF07 guard.
do $$declare f record; body text; executor text; n int:=0;
begin
 for f in select oid,oid::regprocedure sig,proname from pg_proc where pronamespace='public'::regnamespace
 and proname in ('df07_begin_checkout','df07_reserve_paid_ticket','df07_link_checkout','df07_reconcile_signed_payment','df07_settle_payment')
 and not prosecdef loop
  executor:=case when f.proname in ('df07_reconcile_signed_payment','df07_settle_payment') then 'org04_payment_owner' else 'org04_checkout_owner' end;
  body:=pg_get_functiondef(f.oid);
  if position($guard$current_user NOT IN ('postgres','service_role')$guard$ in body)=0 then raise exception 'DF07 drift';end if;
  execute replace(body,$guard$current_user NOT IN ('postgres','service_role')$guard$,format('current_user <> %L',executor));
  execute format('alter function %s set search_path=pg_catalog',f.sig);
  execute format('grant execute on function %s to %I',f.sig,executor);
  n:=n+1;
 end loop;
 if n<>5 then raise exception 'DF07 signature mismatch'; end if;
end $$;
alter function public.generate_ticket_number() set search_path=pg_catalog,public;
grant usage on sequence public.ticket_number_seq to org04_checkout_owner;
grant execute on function public.generate_ticket_number() to org04_checkout_owner;
-- Remove all temporary owner rights, including the separate self-grant.
do $$declare n text;
begin
 foreach n in array array['status','scan','binding','free','checkout','payment','inbox','denial','expiry','review','capacity'] loop
  n:='org04_'||n||'_owner';
  execute format('revoke create on schema public,org04 from %I',n);
  if exists(select from pg_auth_members where roleid=n::regrole and member=current_user::regrole and grantor=current_user::regrole)
  then execute format('revoke %I from %I',n,current_user);end if;
 end loop;
end $$;
-- Refuse unexpected role delegation even when rights would only be reachable via SET ROLE.
do $$declare r record;begin
 for r in select * from pg_roles where rolname ~ '^org04_.*_owner$' or rolname in ('looga_payment_caller','looga_denial_writer','looga_inbox_executor') loop
 if r.rolsuper or r.rolcanlogin or r.rolinherit or r.rolbypassrls or r.rolcreaterole or r.rolcreatedb
 or exists(select from pg_auth_members where member=r.oid or
  (roleid=r.oid and not (member=current_user::regrole and grantor=10 and admin_option and not set_option and not inherit_option)))
 or pg_has_role('authenticated',r.oid,'SET') or pg_has_role('anon',r.oid,'SET')
 or pg_has_role('service_role',r.oid,'SET') or pg_has_role('authenticator',r.oid,'SET')
 or has_schema_privilege(r.oid,'public','create') or has_schema_privilege(r.oid,'org04','create')
 then raise exception 'unsafe role %',r.rolname;end if;
 end loop;
end $$;
-- Only the JWT-verifying PostgREST gateway may switch into a payment role.
-- No inheritance and no ADMIN option. No user-facing token issued by this migration.
grant looga_payment_caller,looga_inbox_executor to authenticator with inherit false,set true;
do $$declare t text;begin
 foreach t in array array['looga_payment_caller','looga_inbox_executor'] loop
 if not pg_has_role('authenticator',t,'SET') or pg_has_role('authenticator',t,'USAGE')
 or exists(select from pg_auth_members where roleid=t::regrole and member='authenticator'::regrole and admin_option)
 or exists(select from pg_roles r where rolname in ('anon','authenticated','service_role') and (pg_has_role(r.oid,t,'SET') or pg_has_role(r.oid,t,'USAGE')))
 then raise exception 'Unsafe payment delegation';end if;
 end loop;
end $$;
-- No client role can assume an owner, inbox or payment identity.
do $$declare n text; state jsonb; expected jsonb; r record;begin
 if (select count(*) from pg_roles where rolname like 'org04%owner' or rolname in ('looga_payment_caller','looga_inbox_executor','looga_denial_writer'))<>14
 or exists(select from pg_roles t cross join pg_roles c where (t.rolname like 'org04%owner' or t.rolname in ('looga_payment_caller','looga_inbox_executor','looga_denial_writer'))
 and c.rolname in ('authenticated','anon','service_role') and (pg_has_role(c.oid,t.oid,'SET') or pg_has_role(c.oid,t.oid,'USAGE')))
 or exists(select from pg_roles t where (t.rolname like 'org04%owner' or t.rolname like 'looga%') and
 (t.rolsuper or t.rolcanlogin or t.rolinherit or t.rolbypassrls or has_schema_privilege(t.oid,'auth','USAGE') or has_schema_privilege(t.oid,'public','CREATE')))
 then raise exception 'Technical delegation error';end if;
 if exists(select from pg_roles r0 cross join pg_proc p where r0.rolname in ('anon','authenticated','service_role')
 and (p.pronamespace='org04'::regnamespace or (p.pronamespace='public'::regnamespace and proname in
 ('accept_verified_notification','settle_once','df07_begin_checkout','df07_reserve_paid_ticket','df07_settle_payment','df07_link_checkout','df07_reconcile_signed_payment','expire_stale_pending_tickets','validate_ticket_scan','review_pending')))
 and has_function_privilege(r0.oid,p.oid,'execute')) then raise exception 'Unsafe RPC';end if;
 if exists(select from pg_roles c cross join pg_class t where c.rolname in ('anon','authenticated','service_role','looga_payment_caller','looga_inbox_executor')
 and t.relnamespace='public'::regnamespace and t.relname in ('tickets','ticket_scans','payments','payout_requests')
 and (has_table_privilege(c.oid,t.oid,'insert,update,delete,truncate') or has_any_column_privilege(c.oid,t.oid,'insert,update')))
 then raise exception 'Direct write path'; end if;
 if (select count(*) from pg_class where relnamespace='org04'::regnamespace and relkind='r' and relrowsecurity and relforcerowsecurity)<>9
 or not exists(select from pg_trigger where tgname='org04_payout_stop' and tgenabled='O')
 or not exists(select from pg_trigger where tgname='org04_terminal' and tgenabled='O')
 or exists(select from org04.expiry_config)
 or not has_function_privilege('authenticated','public.create_free_ticket(uuid,uuid,integer)','execute')
 or not has_function_privilege('authenticated','public.free_once(uuid,uuid,integer,uuid)','execute')
 or has_function_privilege('looga_payment_caller','public.accept_verified_notification(text,text,uuid,uuid,uuid,uuid,integer,text,text)','execute')
 then raise exception 'Postcondition failed';end if;
 for r in select * from org04_s09_backup.baseline where item like 'data.%' loop
 n:=substring(r.item from 6);
 execute format('select jsonb_build_array(count(*),md5(coalesce(string_agg(md5((to_jsonb(t)-$1::text[])::text),'''' order by id),''''))) from public.%I t',n)
 into state using case when n='staff_accounts' then array['authorization_version','authorization_changed_at'] else array[]::text[] end;
 if state is distinct from r.value then raise exception 'Data changed %',n;end if;
 end loop;
end $$;
