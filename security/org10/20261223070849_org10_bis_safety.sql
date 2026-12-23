-- ORG10-BIS. Preserve committed occurrence rights when changing its state.
set local lock_timeout='3s';
set local statement_timeout='30s';

create function org10.occurrence_cancel_guard() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
begin
  perform pg_advisory_xact_lock(406017);
  if new.event_id is distinct from old.event_id then
    raise check_violation using message='Une occurrence ne peut pas changer d’événement';
  end if;
  if new.state='cancelled' and old.state is distinct from 'cancelled' and (
    exists(select from public.tickets t join public.ticket_types tt on tt.id=t.ticket_type_id
      where tt.org10_occurrence_id=old.id and t.status in ('pending','valid','used')) or
    exists(select from org10.holds h where h.occurrence_id=old.id and h.state='active'
      and h.expires_at>clock_timestamp())) then
    raise check_violation using message='Occurrence déjà engagée, fermeture des ventes possible';
  end if;
  return new;
end $$;
create trigger org10_occurrence_cancel_guard before update on org10.occurrences
for each row execute function org10.occurrence_cancel_guard();
revoke all on function org10.occurrence_cancel_guard() from public,anon,authenticated,service_role;
