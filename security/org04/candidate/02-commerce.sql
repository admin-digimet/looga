do $gate$
begin
 if current_setting('looga.org04_transaction',true) is distinct from pg_current_xact_id()::text
 or current_setting('looga.org04_candidate',true) is distinct from 'isolated-rehearsal'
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
