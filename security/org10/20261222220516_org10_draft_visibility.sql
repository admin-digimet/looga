-- Existing permissive policies include a public true predicate. This
-- restrictive policy also protects the new ticket configuration on drafts.
create policy org10_ticket_type_visibility on public.ticket_types as restrictive
for select to anon,authenticated using (
  exists (
    select 1 from public.events e join public.organizers o on o.id=e.organizer_id
    where e.id=ticket_types.event_id
      and ((e.status='published' and o.is_approved and not o.is_suspended) or o.user_id=auth.uid())
  ) or (
    auth.uid() is not null and exists (
      select 1 from public.tickets t where t.ticket_type_id=ticket_types.id
    )
  )
);

-- An issued ticket keeps its original benefits and conditions. New prices
-- remain prospective and are still subject to the existing pending guard.
create function org10.entitlements_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
begin
  if (old.org10_config is not null or new.org10_config is not null)
    and (old.name,coalesce(old.description,''),coalesce(old.advantages,''),coalesce(old.org10_config->'benefits','[]'::jsonb),
      coalesce(old.org10_config->>'conditions','')) is distinct from
      (new.name,coalesce(new.description,''),coalesce(new.advantages,''),coalesce(new.org10_config->'benefits','[]'::jsonb),
      coalesce(new.org10_config->>'conditions',''))
    and exists(select from public.tickets where ticket_type_id=old.id)
    then raise check_violation using message='Avantages ou conditions déjà attribués'; end if;
  return new;
end $$;
create trigger org10_entitlements_guard before update on public.ticket_types
for each row execute function org10.entitlements_guard();
revoke all on function org10.entitlements_guard() from public,anon,authenticated,service_role;
