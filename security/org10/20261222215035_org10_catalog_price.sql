-- PostgREST computed column, evaluated at query time for price filters and sort.
create function public.org10_min_price(ev public.events) returns integer
language sql stable security definer set search_path=pg_catalog as $$
  select min(t.price) from public.events e
    join public.organizers o on o.id=e.organizer_id
    join public.ticket_types t on t.event_id=e.id
  where e.id=ev.id and e.status='published' and o.is_approved and not o.is_suspended
    and org10.offer(e,t)->>'state' in ('available','low')
$$;
revoke all on function public.org10_min_price(public.events) from public,anon,authenticated,service_role;
grant execute on function public.org10_min_price(public.events) to anon,authenticated;
