-- Delete only the exact synthetic fixture created by concurrency-setup.sql.
do $$
declare r uuid:='__RUN__'; ev uuid:=md5(r::text||':event')::uuid; org0 uuid:=md5(r::text||':org')::uuid;
  a uuid:=md5(r::text||':a')::uuid; b uuid:=md5(r::text||':b')::uuid; owner0 uuid:=md5(r::text||':owner')::uuid;
begin
  if r='00000000-0000-0000-0000-000000000000' or not exists(
    select from public.events where id=ev and title='ORG10 BIS '||r and organizer_id=org0)
    or not exists(select from public.organizers where id=org0 and user_id=owner0 and name='ORG10 BIS '||r)
    or exists(select from public.tickets where event_id=ev)
    or exists(select from org10.holds where event_id=ev and actor not in (a,b))
    then raise exception 'Nettoyage refusé, vérifier les identifiants de recette'; end if;
  delete from org10.hold_items where hold_id in(select id from org10.holds where event_id=ev);
  delete from org10.holds where event_id=ev;
  delete from public.ticket_types where event_id=ev and id in(md5(r::text||':day')::uuid,md5(r::text||':pass')::uuid);
  delete from public.ticket_types where event_id=ev and id=md5(r::text||':type')::uuid;
  delete from public.events where id=ev;
  delete from public.organizers where id=org0 and user_id=owner0;
  delete from auth.users where (id=owner0 and email='org10bis-owner-'||r||'@example.invalid')
    or (id=a and email='org10bis-a-'||r||'@example.invalid')
    or (id=b and email='org10bis-b-'||r||'@example.invalid');
end $$;
