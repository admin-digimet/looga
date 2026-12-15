-- Run in a single transaction after 20261215150627. Existing ORG04 triggers stay enabled.
set local lock_timeout='3s';
set local statement_timeout='20s';
select pg_advisory_xact_lock(406017);
select pg_advisory_xact_lock(4050501);
do $$begin
 if not exists(select from pg_trigger where tgrelid='public.profiles'::regclass and tgname='tr_prevent_profile_privilege_change' and tgenabled='O')
 or (select count(*) from pg_class where relnamespace='org05'::regnamespace and relkind='r' and relrowsecurity and relforcerowsecurity)<>3
 or exists(select from org05.invitations) then raise exception 'Unexpected baseline';end if;
end $$;

-- Keep the quota implementation private. Stale commands are conflicts, not retryable database errors.
alter function public.org05_issue(text,text,text,uuid,uuid) set schema org05;
revoke all on function org05.org05_issue(text,text,text,uuid,uuid) from authenticated;
alter function public.org05_cancel(uuid,integer) set schema org05;
revoke all on function org05.org05_cancel(uuid,integer) from authenticated;

create function public.org05_issue(p_name text,p_email text,p_hash text,p_request uuid,p_existing uuid default null,p_version integer default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid; result jsonb;
begin
 perform pg_advisory_xact_lock(406017);
 perform pg_advisory_xact_lock(4050501);
 o:=org05.owner_org();
 if p_name ~ '[[:cntrl:]]' or p_email ~ '[[:cntrl:]]' or (p_existing is null)<>(p_version is null)
 then raise invalid_parameter_value;end if;
 if p_existing is not null and not exists(select from org05.attempts where organizer_id=o and request_id=p_request)
 and not exists(select from org05.invitations where id=p_existing and organizer_id=o and issuer_id=org04.actor() and version=p_version)
 then raise exception using errcode='PT409',message='stale';end if;
 result:=org05.org05_issue(p_name,p_email,p_hash,p_request,p_existing);
 return result;
exception when serialization_failure or unique_violation then raise exception using errcode='PT409',message='conflict';
end $$;

create function public.org05_cancel(p_id uuid,p_version integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
begin
 perform pg_advisory_xact_lock(406017);
 return org05.org05_cancel(p_id,p_version);
exception when serialization_failure then raise exception using errcode='PT409',message='conflict';
end $$;

-- Only the server can bind delivery to the exact digest it generated. A client-created digest stays unusable.
create function public.org05_delivery(p_hash text,p_state text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare i org05.invitations; organization text;
begin
 perform pg_advisory_xact_lock(406017);
 perform pg_advisory_xact_lock(4050501);
 select * into strict i from org05.invitations where token_hash=decode(p_hash,'hex') and status='pending'
 and expires_at>clock_timestamp() for update;
 select o.name into strict organization from public.organizers o join public.profiles p on p.id=o.user_id
 where o.id=i.organizer_id and o.user_id=i.issuer_id and o.is_approved and not o.is_suspended and p.is_active and p.role='organizer';
 if p_state='inspect' and i.delivery in ('sent','unknown') then
  return jsonb_build_object('organization',organization,'name',i.name,'email',i.email);
 end if;
 if p_state='claim' and i.delivery='not_sent' then
  update org05.invitations set delivery='unknown' where id=i.id;
 elsif p_state in ('sent','failed') and i.delivery='unknown' then
  update org05.invitations set delivery=p_state,last_sent_at=clock_timestamp() where id=i.id;
 else raise insufficient_privilege;end if;
 insert into org05.audit(invitation_id,organizer_id,actor_id,action)values(i.id,i.organizer_id,i.issuer_id,'delivery');
 return jsonb_build_object('organization',organization,'email',i.email);
exception when no_data_found then raise insufficient_privilege;
end $$;

-- Called using the recipient's freshly authenticated JWT. No identity is taken from request fields.
create function public.org05_session() returns jsonb language sql security definer set search_path=pg_catalog as $$
 select jsonb_build_object('uid',org04.actor(),'sid',org04.session_id(true))
$$;

-- Server only. GoTrue credentials never enter SQL. Recheck the same live session and verified identity under lock.
create function public.org05_accept(p_hash text,p_uid uuid,p_sid uuid) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare i org05.invitations; member uuid; previous text;
begin
 perform pg_advisory_xact_lock(406017);
 perform pg_advisory_xact_lock(4050501);
 select * into strict i from org05.invitations where token_hash=decode(p_hash,'hex')
 and delivery in ('sent','unknown') and status='pending' and expires_at>clock_timestamp() for update;
 if not exists(select from public.organizers o join public.profiles a on a.id=o.user_id
 where o.id=i.organizer_id and o.user_id=i.issuer_id and o.is_approved and not o.is_suspended and a.is_active and a.role='organizer')
 or not exists(select from auth.users u join auth.sessions s on s.user_id=u.id
 where u.id=p_uid and s.id=p_sid and s.created_at between clock_timestamp()-interval '5 minutes' and clock_timestamp()
 and (s.not_after is null or s.not_after>clock_timestamp()) and lower(u.email)=i.email
 and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())
 and not exists(select from org04.signed_out where sid=s.id) for share of u,s)
 or exists(select from public.organizers where user_id=p_uid)
 or exists(select from public.staff_accounts where user_id=p_uid)
 then raise insufficient_privilege;end if;
 select role into strict previous from public.profiles where id=p_uid and is_active and role in ('user','staff') for update;
 if previous='user' then
  update public.profiles set role='staff' where id=p_uid and role='user' and is_active;
 end if;
 if not exists(select from public.profiles where id=p_uid and role='staff' and is_active) then raise insufficient_privilege;end if;
 insert into public.staff_accounts(organizer_id,user_id,name) values(i.organizer_id,p_uid,i.name) returning id into member;
 update org05.invitations set status='accepted',accepted_at=clock_timestamp(),staff_id=member where id=i.id and expires_at>clock_timestamp();
 if not found then raise insufficient_privilege;end if;
 insert into org05.audit(invitation_id,organizer_id,actor_id,action) values(i.id,i.organizer_id,p_uid,'accept');
 return member;
exception when no_data_found then raise insufficient_privilege;
end $$;
revoke all on function public.org05_issue(text,text,text,uuid,uuid,integer),public.org05_cancel(uuid,integer),public.org05_session(),public.org05_delivery(text,text),public.org05_accept(text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.org05_issue(text,text,text,uuid,uuid,integer),public.org05_cancel(uuid,integer),public.org05_session() to authenticated;
grant execute on function public.org05_delivery(text,text),public.org05_accept(text,uuid,uuid) to service_role;

create or replace function org05.safe_row(i org05.invitations) returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',i.id,'name',i.name,'email',i.email,'status',case when i.status='pending' and i.expires_at<=statement_timestamp() then 'expired' else i.status end,'delivery',i.delivery,'created_at',i.created_at,'expires_at',i.expires_at,'version',i.version,'accepted_at',i.accepted_at,'sent_at',case when i.delivery='sent' then i.last_sent_at end)
$$;
