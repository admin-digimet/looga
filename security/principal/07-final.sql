-- All V4 postconditions, including the initially empty expiry policy, have passed.
-- Preserve the existing 30-minute threshold, but require an absence_verified
-- decision and every ORG04 exclusion. Never cancel based on age alone.
insert into org04.expiry_config(singleton,age_minutes) values(true,30);
create or replace function public.expire_stale_pending_tickets(p_minutes integer default 30)
returns integer language plpgsql security invoker set search_path=pg_catalog as $$
begin
 if current_user <> 'postgres' or p_minutes is distinct from 30 then raise insufficient_privilege;end if;
 return public.expire_verified();
end $$;
revoke all on function public.expire_stale_pending_tickets(integer) from public,anon,authenticated,service_role;
do $post$
begin
 if not has_function_privilege('postgres','public.expire_verified()','execute')
 or (select count(*) from pg_class where relnamespace='org05'::regnamespace and relkind='r' and relrowsecurity and relforcerowsecurity)<>3
 or not exists(select from pg_trigger where tgrelid='public.profiles'::regclass and tgname='tr_prevent_profile_privilege_change' and tgenabled='O')
 or not exists(select from pg_trigger where tgrelid='public.event_staff_assignments'::regclass and tgname='org04_assignment' and tgenabled='O')
 or not exists(select from pg_policy where polrelid='public.event_staff_assignments'::regclass and polname='org06_scope' and not polpermissive)
 or exists(select from pg_roles r cross join pg_class c where c.relnamespace='org05'::regnamespace and c.relkind='r'
  and r.rolname in ('anon','authenticated','service_role') and has_table_privilege(r.oid,c.oid,'select,insert,update,delete,truncate'))
 or exists(select from pg_roles r where r.rolname in ('anon','authenticated','service_role')
  and (has_table_privilege(r.oid,'public.event_staff_assignments','insert,update,delete')
  or has_any_column_privilege(r.oid,'public.event_staff_assignments','insert,update')))
 or exists(select from pg_proc p where pronamespace='public'::regnamespace and proname ~ '^org0[56]_' and has_function_privilege('anon',p.oid,'execute'))
 or has_function_privilege('authenticated','public.org05_accept(text,uuid,uuid)','execute')
 or has_function_privilege('authenticated','public.org05_delivery(text,text)','execute')
 or not has_function_privilege('authenticated','public.org06_change(text,jsonb)','execute')
 or not has_function_privilege('authenticated','public.org06_board()','execute')
 or exists(select from public.event_staff_assignments)
 then raise exception 'Principal final gate failed'; end if;
end $post$;
do $$begin
 if exists(select from pg_roles r cross join pg_proc p where r.rolname in ('anon','authenticated','service_role')
 and p.pronamespace='public'::regnamespace and p.proname in
 ('checkout_once','link_once','expire_verified','settle_once','accept_verified_notification','expire_stale_pending_tickets')
 and has_function_privilege(r.oid,p.oid,'execute')) then raise exception 'External financial gateway open'; end if;
 if not exists(select from org04.expiry_config where singleton and age_minutes=30)
 or exists(select from org04.decisions where kind='absence_verified') then raise exception 'Unexpected expiry configuration';end if;
end $$;
