-- Only for immediate reversal before any activity. Execute inside a transaction on Test.
-- If receipts exist, preserve them and reconcile instead of running this procedure.
do $$declare rec record; n text; item jsonb; grantee_name text;
begin
 if to_regclass('org04_s09_backup.baseline') is null or current_user<>'postgres' then raise exception 'No baseline';end if;
 perform pg_advisory_xact_lock(406017);
 revoke looga_payment_caller,looga_inbox_executor from authenticator;
 for rec in select oid::regclass rel from pg_class where relnamespace='org04'::regnamespace and relkind='r' loop
  execute format('lock table %s in access exclusive mode',rec.rel);
  execute format('select 1 from %s limit 1',rec.rel) into n;
  if n is not null then raise exception 'Stop: preserve operational records';end if;
 end loop;
 for rec in select rolname from pg_roles where rolname like 'org04%owner' loop
  execute format('grant %I to postgres with inherit true, set true',rec.rolname);
 end loop;
 for rec in select tgname,tgrelid::regclass rel from pg_trigger where tgname like 'org04_%' and not tgisinternal and tgrelid in (select oid from pg_class where relnamespace='public'::regnamespace) loop
  execute format('drop trigger %I on %s',rec.tgname,rec.rel);
 end loop;
 for rec in select tablename,policyname from pg_policies where schemaname='public' and policyname like 'org04_%' loop
  execute format('drop policy %I on public.%I',rec.policyname,rec.tablename);
 end loop;
 for rec in select oid::regprocedure sig from pg_proc where pronamespace='public'::regnamespace and proname in
 ('set_staff_active','issue_scan_binding','renew_scan_binding','revoke_scan_binding','scan_online','scan_list','create_free_ticket',
 'expire_verified','checkout_once','link_once','accept_verified_notification','settle_once','free_once','review_pending','payout_closed','payment_cases')
 loop execute format('drop function %s',rec.sig);end loop;
 alter function public.validate_ticket_scan(text,uuid,uuid,text) owner to postgres;
 alter function org04.issue_free(uuid,uuid,integer) rename to create_free_ticket;
 alter function org04.create_free_ticket(uuid,uuid,integer) set schema public;
 alter table public.staff_accounts drop column authorization_version,drop column authorization_changed_at;
 for item in select jsonb_array_elements(value) from org04_s09_backup.baseline where baseline.item='functions' loop
  if split_part(item->>'sig','(',1) in ('df07_begin_checkout','df07_reserve_paid_ticket','df07_link_checkout','df07_reconcile_signed_payment','df07_settle_payment','validate_ticket_scan','create_free_ticket','generate_ticket_number') then
   execute (item->>'ddl');
  end if;
  for rec in select * from aclexplode((item->>'acl')::aclitem[]) where privilege_type='EXECUTE' loop
   grantee_name:=case when rec.grantee=0 then 'PUBLIC' else quote_ident(pg_get_userbyid(rec.grantee)) end;
   execute format('grant execute on function %s to %s',item->>'sig',grantee_name);
  end loop;
 end loop;
 for item in select jsonb_array_elements(value) from org04_s09_backup.baseline where baseline.item='relations' loop
  for rec in select * from aclexplode((item->>'acl')::aclitem[]) where grantee in (0,'anon'::regrole,'authenticated'::regrole,'service_role'::regrole) loop
   grantee_name:=case when rec.grantee=0 then 'PUBLIC' else quote_ident(pg_get_userbyid(rec.grantee)) end;
   execute format('grant %s on %s public.%I to %s',rec.privilege_type,case when item->>'kind'='S' then 'sequence' else 'table' end,item->>'name',grantee_name);
  end loop;
 end loop;
 for item in select jsonb_array_elements(value) from org04_s09_backup.baseline where baseline.item='columns' loop
  for rec in select * from aclexplode((item->>'acl')::aclitem[]) where grantee in (0,'anon'::regrole,'authenticated'::regrole,'service_role'::regrole) loop
   grantee_name:=case when rec.grantee=0 then 'PUBLIC' else quote_ident(pg_get_userbyid(rec.grantee)) end;
   execute format('grant %s (%I) on public.%I to %s',rec.privilege_type,item->>'col',item->>'name',grantee_name);
  end loop;
 end loop;
 drop policy org04_binding_update on org04.bindings;
 for rec in select oid::regprocedure sig from pg_proc where pronamespace='org04'::regnamespace loop execute format('drop function %s',rec.sig);end loop;
 for rec in select oid::regclass rel from pg_class where relnamespace='org04'::regnamespace and relkind='r' loop execute format('drop table %s',rec.rel);end loop;
 drop schema org04;
 for rec in select rolname from pg_roles where rolname like 'org04%owner' or rolname in ('looga_inbox_executor','looga_payment_caller','looga_denial_writer') loop
  execute format('revoke all on all tables in schema public from %I',rec.rolname);
  execute format('revoke all on all functions in schema public from %I',rec.rolname);
  execute format('revoke all on all sequences in schema public from %I',rec.rolname);
  execute format('revoke all on schema public from %I',rec.rolname);
  execute format('drop role %I',rec.rolname);
 end loop;
end $$;
do $$declare item jsonb; rec record;begin
 for item in select jsonb_array_elements(value) from org04_s09_backup.baseline where baseline.item='functions' loop
 if pg_get_functiondef((item->>'sig')::regprocedure) is distinct from item->>'ddl' then raise exception 'Definition mismatch %',item->>'sig';end if;
 end loop;
 if exists(select from pg_roles where rolname like 'org04%owner') then raise exception 'Residual role';end if;
end $$;
