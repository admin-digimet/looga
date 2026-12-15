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
