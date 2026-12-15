-- Apply only inside the same transaction as 01 to 03.
do $$begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'isolated-rehearsal'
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
commit;
