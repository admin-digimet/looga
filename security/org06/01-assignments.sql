-- Single transaction. Baseline on Test had no assignments. Stop on drift.
set local lock_timeout='4s';
select pg_advisory_xact_lock(406017);
lock table public.event_staff_assignments in access exclusive mode;
do $$begin
 if exists(select from public.event_staff_assignments) or not exists(select from pg_trigger where tgrelid='public.event_staff_assignments'::regclass and tgname='org04_assignment' and tgenabled='O') then raise exception 'Reconcile assignments before migration'; end if;
end$$;
alter table public.event_staff_assignments
 add column valid_from timestamptz not null,
 add column valid_until timestamptz not null,
 add column revision uuid not null default gen_random_uuid(),
 add constraint org06_period check(isfinite(valid_from) and isfinite(valid_until) and valid_from<valid_until);
revoke insert,update,delete on public.event_staff_assignments from public,anon,authenticated,service_role;

-- The organizer branch remains unchanged. The staff branch also checks the
-- current account epoch and the live Auth session, including for list reads.
create or replace function public.df07_can_scan_event(p_event_id uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 if exists(select from public.events e join public.organizers o on o.id=e.organizer_id
 join public.profiles p on p.id=o.user_id where e.id=p_event_id and o.user_id=auth.uid()
 and o.is_approved and not o.is_suspended and p.role='organizer' and p.is_active) then return true; end if;
 return exists(select from public.event_staff_assignments a
 join public.events e on e.id=a.event_id join public.organizers o on o.id=e.organizer_id
 join public.profiles op on op.id=o.user_id and op.is_active and op.role='organizer'
 join public.staff_accounts sa on sa.id=a.staff_id and sa.organizer_id=o.id
 join public.profiles p on p.id=sa.user_id
 join auth.sessions s on s.user_id=p.id and s.id=org04.session_id()
 where e.id=p_event_id and p.id=auth.uid() and sa.is_active and p.role='staff' and p.is_active
 and (sa.authorization_changed_at is null or s.created_at>sa.authorization_changed_at)
 and o.is_approved and not o.is_suspended and e.status='published'
 and e.start_at<=clock_timestamp() and e.end_at>clock_timestamp()
 and a.valid_from<=clock_timestamp() and a.valid_until>clock_timestamp());
exception when insufficient_privilege then return false;
end $$;
-- Do not expose the private eligibility check as a new public RPC.
create schema org06;
revoke all on schema org06 from public,anon,authenticated,service_role;
create function org06.visible(eid uuid,sid uuid) returns boolean language sql security definer set search_path=pg_catalog as $$
 select exists(select from public.events e join public.organizers o on o.id=e.organizer_id
 join public.staff_accounts s on s.id=sid and s.organizer_id=o.id
 where e.id=eid and (auth.uid()=o.user_id or auth.uid()=s.user_id) and public.df07_can_scan_event(eid))
$$;
revoke all on function org06.visible(uuid,uuid) from public,anon,service_role;
grant execute on function org06.visible(uuid,uuid) to authenticated;
create policy org06_scope on public.event_staff_assignments as restrictive for select to authenticated
 using(org06.visible(event_id,staff_id));

create function public.org06_board() returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid:=org05.owner_org();
begin
 return jsonb_build_object(
 'events',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'start',start_at,'end',end_at,'timezone',timezone,
 'eligible',status in ('published','draft') and start_at<end_at and end_at>clock_timestamp()) order by start_at)
 from public.events where organizer_id=o),'[]'),
 'agents',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'active',s.is_active and p.is_active and p.role='staff') order by s.name)
 from public.staff_accounts s join public.profiles p on p.id=s.user_id where s.organizer_id=o),'[]'),
 'links',coalesce((select jsonb_agg(jsonb_build_object('event',e.id,'agent',s.id,'revision',a.revision,'start',a.valid_from,'end',a.valid_until,
 'state',case when e.status in ('cancelled','past') or e.end_at<=clock_timestamp() or a.valid_until<=clock_timestamp() then 'expired'
 when not s.is_active or not p.is_active or p.role<>'staff' or e.start_at is null or e.end_at is null then 'suspended'
 when e.status<>'published' or e.start_at>clock_timestamp() or a.valid_from>clock_timestamp() then 'scheduled' else 'active' end))
 from public.event_staff_assignments a join public.staff_accounts s on s.id=a.staff_id join public.profiles p on p.id=s.user_id
 join public.events e on e.id=a.event_id where s.organizer_id=o and e.organizer_id=o),'[]'),
 'history',coalesce((select jsonb_agg(x order by x.id desc) from (select id,at_time,kind,detail::jsonb as change from org04.decisions
 where target=o and kind in ('org06_create','org06_edit','org06_remove') order by id desc limit 200) x),'[]'));
end $$;

create function public.org06_change(operation text,items jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare o uuid; u uuid:=org04.actor(); batch uuid:=gen_random_uuid(); i jsonb; e public.events; s public.staff_accounts;
 a public.event_staff_assignments; lo timestamptz; hi timestamptz; n int; reason text;
begin
 perform pg_advisory_xact_lock(406017);
 begin
  o:=org05.owner_org();
  n:=jsonb_array_length(items);
  if operation is null or operation not in ('create','edit','remove') or n is null or n not between 1 and 100
   or n<>(select count(distinct ((v->>'agent')::uuid,(v->>'event')::uuid)) from jsonb_array_elements(items) v)
   then raise invalid_parameter_value;end if;
  for i in select value from jsonb_array_elements(items) loop
   if jsonb_typeof(i)<>'object' or i-array['event','agent','revision','start','end']<>'{}'::jsonb then raise invalid_parameter_value;end if;
   select * into strict e from public.events where id=(i->>'event')::uuid and organizer_id=o for share;
   select * into strict s from public.staff_accounts where id=(i->>'agent')::uuid and organizer_id=o for update;
   select * into a from public.event_staff_assignments where event_id=e.id and staff_id=s.id for update;
   if operation='create' then
    if a.id is not null or i->>'revision' is not null then raise unique_violation; end if;
   elsif a.id is null or a.revision is distinct from (i->>'revision')::uuid then raise unique_violation; end if;
   if operation='remove' then
    delete from public.event_staff_assignments where id=a.id;
    lo:=null;hi:=null;
   else
    if not s.is_active or not exists(select from public.profiles where id=s.user_id and role='staff' and is_active for share)
     or e.status not in ('draft','published') or e.start_at is null or e.end_at is null then raise insufficient_privilege;end if;
    lo:=coalesce((i->>'start')::timestamptz,e.start_at);
    hi:=coalesce((i->>'end')::timestamptz,e.end_at);
    if lo<e.start_at or hi>e.end_at or lo>=hi or hi<=clock_timestamp() or not isfinite(lo) or not isfinite(hi) then raise invalid_parameter_value;end if;
    if operation='create' then
     insert into public.event_staff_assignments(event_id,staff_id,valid_from,valid_until)values(e.id,s.id,lo,hi);
    else
     update public.event_staff_assignments set valid_from=lo,valid_until=hi,revision=gen_random_uuid() where id=a.id;
    end if;
   end if;
   insert into org04.decisions(actor,kind,target,detail) values(u,'org06_'||operation,o,
    jsonb_build_object('event',e.id,'agent',s.id,'batch',batch,'size',n,'previousStart',a.valid_from,'previousEnd',a.valid_until,'start',lo,'end',hi)::text);
  end loop;
  return jsonb_build_object('ok',true,'count',n);
 exception when insufficient_privilege or no_data_found or unique_violation or data_exception then
  reason:=case when sqlstate='23505' then 'conflict' when sqlstate like '22%' then 'invalid' else 'denied' end;
 end;
 -- The failed subtransaction has already undone all changes, including version bumps.
 insert into org04.decisions(actor,kind,target,detail) values(u,'org06_denied',coalesce(o,u),reason);
 return jsonb_build_object('ok',false,'reason',reason);
end $$;
revoke all on function public.org06_change(text,jsonb),public.org06_board() from public,anon,service_role;
grant execute on function public.org06_change(text,jsonb),public.org06_board() to authenticated;
