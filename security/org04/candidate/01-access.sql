-- Candidat de laboratoire. Prérequis DF07 et CV10, jamais auto-appliqué.
begin;
do $gate$
begin
 if current_setting('looga.org04_candidate',true) is distinct from 'isolated-rehearsal'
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
