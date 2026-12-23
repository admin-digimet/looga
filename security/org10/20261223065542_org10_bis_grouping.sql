-- ORG10-BIS. Owner-scoped ticket grouping, occurrence boundaries and
-- public next scheduled occurrence. No financial records are changed.
set local lock_timeout='3s';
set local statement_timeout='30s';

create function org10.occurrence_bounds() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare e public.events;
begin
  select * into strict e from public.events where id=new.event_id;
  if e.start_at is null or e.end_at is null or new.starts_at<e.start_at or new.ends_at>e.end_at
    then raise check_violation using message='Occurrence hors de la période de l’événement'; end if;
  return new;
end $$;
create trigger org10_occurrence_bounds before insert or update on org10.occurrences
for each row execute function org10.occurrence_bounds();
create function org10.event_occurrence_bounds() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  if exists(select from org10.occurrences where event_id=old.id
      and (new.start_at is null or new.end_at is null or starts_at<new.start_at or ends_at>new.end_at))
    then raise check_violation using message='La période doit conserver les occurrences'; end if;
  return new;
end $$;
create trigger org10_event_occurrence_bounds before update of start_at,end_at on public.events
for each row execute function org10.event_occurrence_bounds();

create function public.org10_my_ticket_details(p_tickets uuid[]) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare result0 jsonb;
begin
  perform org04.session_id();
  if p_tickets is null or cardinality(p_tickets)>500 then raise invalid_parameter_value; end if;
  select coalesce(jsonb_object_agg(t.id::text,jsonb_build_object('reservationId',r.id,'rights',x.rights)),
    '{}'::jsonb) into result0
  from public.tickets t left join org10.reservation_items i on i.ticket_id=t.id
    left join org10.reservations r on r.id=i.reservation_id and r.actor=t.user_id
    left join org10.ticket_entitlements x on x.ticket_id=t.id
  where t.id=any(p_tickets) and t.user_id=org04.actor() and (r.id is not null or x.ticket_id is not null);
  return result0;
end $$;
create function public.org10_admin_capacity(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare e public.events; result0 jsonb;
begin
  perform org04.session_id();
  select ev.* into e from public.events ev join public.organizers o on o.id=ev.organizer_id
    join public.profiles p on p.id=o.user_id where ev.id=p_event and o.user_id=org04.actor()
      and p.is_active and p.role='organizer' and not o.is_suspended;
  if not found then raise insufficient_privilege; end if;
  select jsonb_build_object('global',jsonb_build_object('limit',e.org10_capacity->'global','used',org10.usage(e)),
    'daily',coalesce(jsonb_agg(jsonb_build_object('day',d,'limit',e.org10_capacity->'daily'->>d::text,
      'used',org10.usage(e,d)) order by d),'[]'::jsonb)) into result0
  from unnest(org10.event_days(e)) d;
  return result0;
end $$;
create function public.org10_next_occurrences(p_events uuid[]) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
  select coalesce(jsonb_object_agg(e.id::text,jsonb_build_object('id',x.id,'startsAt',x.starts_at,
    'endsAt',x.ends_at,'salesOpen',false)), '{}'::jsonb)
  from public.events e join public.organizers o on o.id=e.organizer_id
  cross join lateral (select z.* from org10.occurrences z
    where z.event_id=e.id and z.state='open' and z.starts_at>statement_timestamp()
      and exists(select from public.ticket_types t where t.org10_occurrence_id=z.id and t.is_active
        and not coalesce((t.org10_config->>'suspended')::boolean,true) and org10.available(e,t)>0)
    order by z.starts_at,z.id limit 1) x
  where e.id=any(p_events) and e.status='published' and o.is_approved and not o.is_suspended
$$;
revoke all on function org10.occurrence_bounds(),org10.event_occurrence_bounds() from public,anon,authenticated,service_role;
revoke all on function public.org10_my_ticket_details(uuid[]),public.org10_admin_capacity(uuid),
  public.org10_next_occurrences(uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.org10_my_ticket_details(uuid[]),public.org10_admin_capacity(uuid) to authenticated;
grant execute on function public.org10_next_occurrences(uuid[]) to anon,authenticated;
