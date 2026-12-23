-- Test only. Replace __RUN__ with a fresh UUID. Never use an existing run.
do $$
declare r uuid:='__RUN__'; owner0 uuid:=md5(r::text||':owner')::uuid;
  a uuid:=md5(r::text||':a')::uuid; b uuid:=md5(r::text||':b')::uuid;
  org0 uuid:=md5(r::text||':org')::uuid; ev uuid:=md5(r::text||':event')::uuid;
  tt uuid:=md5(r::text||':type')::uuid; starts timestamptz:=date_trunc('day',now())+interval '10 days 10 hours';
begin
  if r='00000000-0000-0000-0000-000000000000' or exists(select from public.events where id=ev)
    then raise exception 'Identifiant de recette invalide'; end if;
  insert into auth.users(id,email,raw_user_meta_data) values
    (owner0,'org10bis-owner-'||r||'@example.invalid','{"name":"ORG10 BIS"}'),
    (a,'org10bis-a-'||r||'@example.invalid','{"name":"ORG10 BIS"}'),
    (b,'org10bis-b-'||r||'@example.invalid','{"name":"ORG10 BIS"}');
  update public.profiles set role='organizer' where id=owner0;
  insert into auth.sessions(id,user_id) values(md5(r::text||':sa')::uuid,a),(md5(r::text||':sb')::uuid,b);
  insert into public.organizers(id,user_id,name,is_approved) values(org0,owner0,'ORG10 BIS '||r,true);
  insert into public.events(id,organizer_id,title,category,event_date,event_time,start_at,end_at,timezone,location_name,status,org10_capacity)
    values(ev,org0,'ORG10 BIS '||r,'concerts',(starts at time zone 'Africa/Abidjan')::date,'10:00',
      starts,starts+interval '2 hours','Africa/Abidjan','Test','published',
      jsonb_build_object('global',2,'daily',jsonb_build_object((starts at time zone 'Africa/Abidjan')::date::text,2),'purchaseLimit',10));
  insert into public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,org10_config)
    values(tt,ev,'ORG10 BIS',10000,2,2,org10.default_config());
end $$;
