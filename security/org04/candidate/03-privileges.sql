do $gate$
begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'isolated-rehearsal'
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
