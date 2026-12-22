set local lock_timeout='3s';
set local statement_timeout='30s';

create function org10.capacity_write_guard() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
  if new.org10_capacity is distinct from old.org10_capacity and current_user<>'postgres'
    then raise insufficient_privilege using message='Utiliser la gestion de billetterie'; end if;
  return new;
end $$;
create trigger org10_capacity_write_guard before update of org10_capacity on public.events
for each row execute function org10.capacity_write_guard();

create function public.org10_admin_stats(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare e public.events; result0 jsonb;
begin
  perform org04.session_id();
  select ev.* into e from public.events ev join public.organizers o on o.id=ev.organizer_id
    join public.profiles p on p.id=o.user_id where ev.id=p_event_id and o.user_id=org04.actor()
      and p.is_active and p.role='organizer' and not o.is_suspended;
  if not found then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'initial',t.stock_total,
      'issued',s.issued,'held',s.held,'available',greatest(0,least(t.stock_remaining-s.held,
        coalesce((e.org10_capacity->>'global')::bigint,9223372036854775807)-all0.used,
        coalesce(day0.cap,9223372036854775807)-all0.used)),
      'offer',org10.offer(e,t)) order by t.created_at,t.id),'[]'::jsonb)
    into result0 from public.ticket_types t
    cross join lateral (select coalesce(sum(quantity) filter(where status in ('valid','used')),0) issued,
      coalesce(sum(quantity) filter(where status='pending'),0) held from public.tickets where ticket_type_id=t.id) s
    cross join lateral (select coalesce(sum(quantity),0) used from public.tickets
      where event_id=e.id and status in ('pending','valid','used')) all0
    cross join lateral (select min(value::bigint) cap from jsonb_each_text(coalesce(e.org10_capacity->'daily','{}'::jsonb))) day0
    where t.event_id=e.id;
  return result0;
end $$;
revoke all on function org10.capacity_write_guard() from public,anon,authenticated,service_role;
revoke all on function public.org10_admin_stats(uuid) from public,anon,authenticated,service_role;
grant execute on function public.org10_admin_stats(uuid) to authenticated;
