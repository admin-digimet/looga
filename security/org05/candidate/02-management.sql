-- ORG05 private command layer. Only authenticated owner sessions may manage invitations.
create function org05.owner_org() returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid;
begin
 perform org04.session_id(false);
 select a.id into strict o from public.organizers a join public.profiles p on p.id=a.user_id
 where a.user_id=org04.actor() and a.is_approved and not a.is_suspended and p.is_active and p.role='organizer';
 return o;
exception when no_data_found or too_many_rows then raise insufficient_privilege;
end $$;
revoke all on function org05.owner_org() from public,anon,authenticated,service_role;
create function org05.safe_row(i org05.invitations) returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',i.id,'name',i.name,'email',i.email,'status',case when i.status='pending' and i.expires_at<=statement_timestamp() then 'expired' else i.status end,'delivery',i.delivery,'created_at',i.created_at,'expires_at',i.expires_at,'version',i.version,'accepted_at',i.accepted_at)
$$;
revoke all on function org05.safe_row(org05.invitations) from public,anon,authenticated,service_role;
create function public.org05_list() returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid:=org05.owner_org(); r jsonb;
begin
 select coalesce(jsonb_agg(org05.safe_row(i) order by i.created_at desc),'[]'::jsonb) into r from (select * from org05.invitations where organizer_id=o order by created_at desc,id limit 500) i;
 return r;
end $$;
create function public.org05_issue(p_name text,p_email text,p_hash text,p_request uuid,p_existing uuid default null) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid:=org05.owner_org(); u uuid:=org04.actor(); e text:=lower(btrim(p_email)); h bytea; i org05.invitations; a org05.attempts; t timestamptz:=clock_timestamp();
begin
 if p_request is null or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or e is null or char_length(e)>254 or e !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or p_name is null or char_length(btrim(p_name)) not between 1 and 200 then raise invalid_parameter_value; end if;
 h:=decode(p_hash,'hex');
 -- Global lock deliberately serializes quota checks across organizations and recipients.
 perform pg_advisory_xact_lock(4050501);
 -- Revalidate after waiting; authorization changes must not be ignored.
 if org05.owner_org() is distinct from o then raise insufficient_privilege; end if;
 t:=clock_timestamp();
 select * into a from org05.attempts where organizer_id=o and request_id=p_request;
 if found then
  select * into i from org05.invitations where id=a.invitation_id and organizer_id=o;
  if not found or a.email<>e or a.kind<>(case when p_existing is null then 'create' else 'resend' end) or (p_existing is not null and i.id<>p_existing) or i.name<>btrim(p_name) then raise serialization_failure; end if;
  -- Never dispatch email on replay; a new explicit resend is required after uncertainty.
  return org05.safe_row(i)||jsonb_build_object('dispatch',false);
 end if;
 if (select count(*) from org05.attempts where email=e and created_at>t-interval '24 hours')>=5 or (select count(*) from org05.attempts where organizer_id=o and created_at>t-interval '24 hours')>=100 or exists(select 1 from org05.attempts where email=e and created_at>t-interval '60 seconds') then raise exception using errcode='P0001',message='invitation_rate_limited'; end if;
 if p_existing is null then
  update org05.invitations set status='cancelled' where organizer_id=o and email=e and status='pending' and expires_at<=t;
  insert into org05.invitations(organizer_id,issuer_id,name,email,token_hash,created_at,last_sent_at,expires_at) values(o,u,btrim(p_name),e,h,t,t,t+interval '48 hours') returning * into i;
 else
  select * into i from org05.invitations where id=p_existing and organizer_id=o for update;
  if not found or i.status<>'pending' or i.email<>e or i.name<>btrim(p_name) then raise insufficient_privilege; end if;
  update org05.invitations set token_hash=h,version=version+1,delivery='not_sent',last_sent_at=t,expires_at=t+interval '48 hours' where id=i.id returning * into i;
 end if;
 insert into org05.attempts(invitation_id,organizer_id,email,request_id,kind,created_at) values(i.id,o,e,p_request,case when p_existing is null then 'create' else 'resend' end,t);
 insert into org05.audit(invitation_id,organizer_id,actor_id,action) values(i.id,o,u,case when p_existing is null then 'create' else 'resend' end);
 return org05.safe_row(i)||jsonb_build_object('dispatch',true);
end $$;
create function public.org05_cancel(p_id uuid,p_version integer) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid:=org05.owner_org(); i org05.invitations;
begin
 perform pg_advisory_xact_lock(4050501);
 if org05.owner_org() is distinct from o then raise insufficient_privilege; end if;
 select * into i from org05.invitations where id=p_id and organizer_id=o for update;
 if not found then raise insufficient_privilege; end if;
 if p_version is distinct from i.version then raise serialization_failure; end if;
 if i.status='cancelled' then return org05.safe_row(i); end if;
 if i.status<>'pending' then raise serialization_failure; end if;
 update org05.invitations set status='cancelled' where id=i.id returning * into i;
 insert into org05.audit(invitation_id,organizer_id,actor_id,action) values(i.id,o,org04.actor(),'cancel');
 return org05.safe_row(i);
end $$;
revoke all on function public.org05_list(),public.org05_issue(text,text,text,uuid,uuid),public.org05_cancel(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.org05_list(),public.org05_issue(text,text,text,uuid,uuid),public.org05_cancel(uuid,integer) to authenticated;
