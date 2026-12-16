-- After principal_df07_cv10_org04_org05_org06_secure_sync. No data operations.
set local lock_timeout='3s';
select pg_advisory_xact_lock(406017);
do $$begin
 if not exists(select from pg_proc where oid='public.org05_accept(text,uuid,uuid)'::regprocedure and prosecdef and proowner='postgres'::regrole)
 or not exists(select from pg_proc where oid='public.org06_change(text,jsonb)'::regprocedure and prosecdef and proowner='postgres'::regrole)
 or not exists(select from pg_trigger where tgrelid='public.event_staff_assignments'::regclass and tgname='org04_assignment' and tgenabled='O')
 then raise exception 'Missing protected commands'; end if;
end $$;
revoke insert,update,delete,truncate,trigger,references on public.staff_accounts,public.event_staff_assignments
 from public,anon,authenticated,service_role;
do $$begin
 if exists(select from pg_roles r cross join pg_class c where r.rolname in ('anon','authenticated','service_role')
 and c.oid in ('public.staff_accounts'::regclass,'public.event_staff_assignments'::regclass)
 and (has_table_privilege(r.oid,c.oid,'insert,update,delete,truncate,references,trigger')
 or has_any_column_privilege(r.oid,c.oid,'insert,update,references')))
 or not has_function_privilege('service_role','public.org05_accept(text,uuid,uuid)','execute')
 or not has_function_privilege('authenticated','public.org06_change(text,jsonb)','execute')
 or not has_column_privilege('org04_status_owner','public.staff_accounts','authorization_version','update')
 or not has_table_privilege('authenticated','public.event_staff_assignments','select')
 then raise exception 'Staff access mismatch';end if;
end $$;
