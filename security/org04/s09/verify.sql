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
-- Final state after both FK hotfixes. The first migration embeds its own earlier gate.
do $$begin
 if (select count(*) from pg_trigger where tgrelid='public.payout_requests'::regclass and tgenabled='O'
 and tgfoid='public.payout_closed()'::regprocedure and ((tgname='org04_payout_update' and tgtype=19)
 or (tgname='org04_payout_delete' and tgtype=11) or (tgname='org04_payout_stop' and tgtype=38)))<>3
 then raise exception 'Incomplete payout freeze';end if;
end $$;
