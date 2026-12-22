-- Test only. Synthetic identities and events; the entire transaction rolls back.
begin;
set local lock_timeout='3s';
do $$
declare
  owner_id uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
  org_id uuid; event_id uuid:=gen_random_uuid(); n integer;
  empty_studio jsonb:='{"version":1,"gallery":[],"artists":[],"activities":[],"schedule":{}}';
  missing_path text;
begin
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data)
    values(owner_id,owner_id::text||'@example.invalid','{}','{}'),
          (outsider,outsider::text||'@example.invalid','{}','{}');
  insert into public.organizers(user_id,name,is_approved,is_suspended)
    values(owner_id,'ORG09 synthetic',true,false) returning id into org_id;
  insert into public.events(id,organizer_id,title,description,category,event_date,event_time,
    start_at,end_at,timezone,location_name,city,status,studio_content)
    values(event_id,org_id,'ORG09 synthetic','Description','concerts',current_date+30,'22:00',
      (current_date+30+time '22:00') at time zone 'Africa/Abidjan',
      (current_date+31+time '04:00') at time zone 'Africa/Abidjan',
      'Africa/Abidjan','Salle','Abidjan','draft',empty_studio);
  insert into public.ticket_types(event_id,name,price,stock_total,stock_remaining)
    values(event_id,'Gratuit',0,10,10);
  perform set_config('request.jwt.claims',json_build_object('sub',outsider,'role','authenticated')::text,true);
  set local role authenticated;
  if exists(select 1 from public.events where id=event_id) then raise exception 'Draft visible to outsider'; end if;
  update public.events set title='forbidden' where id=event_id;
  get diagnostics n=row_count;
  if n<>0 then raise exception 'Cross-organizer update'; end if;
  perform set_config('request.jwt.claims',json_build_object('sub',owner_id,'role','authenticated')::text,true);
  if not exists(select 1 from public.events where id=event_id) then raise exception 'Owner cannot read draft'; end if;
  reset role;
  missing_path:=event_id::text||'/'||gen_random_uuid()::text||'.webp';
  update public.events set studio_content=empty_studio||jsonb_build_object(
    'coverPath',missing_path,'artists','[{"id":"a","name":"Artiste","kind":"artist"}]'::jsonb,
    'activities','[{"id":"p","name":"Concert","date":"2099-01-01","start":"22:00","artistIds":["a"]}]'::jsonb)
    where id=event_id;
  update public.events set studio_content=empty_studio||jsonb_build_object('coverPath',missing_path) where id=event_id;
  begin
    update public.events set status='published' where id=event_id;
    raise exception 'Missing media accepted';
  exception when invalid_parameter_value then null; end;
  begin
    update public.events set studio_content=empty_studio||jsonb_build_object('coverPath',gen_random_uuid()::text||'/'||gen_random_uuid()::text||'.webp') where id=event_id;
    raise exception 'Cross-event media accepted';
  exception when check_violation then null; end;
  begin
    update public.events set studio_content=empty_studio||'{"schedule":{"verifiedAddress":"private"}}'::jsonb where id=event_id;
    raise exception 'Private field accepted';
  exception when check_violation then null; end;
  begin
    update public.events set studio_content=empty_studio||'{"artists":[{"id":"a","name":{"bad":true}}]}'::jsonb where id=event_id;
    raise exception 'Malformed artist accepted';
  exception when check_violation then null; end;
  begin
    update public.events set studio_content=empty_studio||'{"artists":[{"id":"a","name":"A"},{"id":"a","name":"B"}]}'::jsonb where id=event_id;
    raise exception 'Duplicate artist accepted';
  exception when check_violation then null; end;
  begin
    update public.events set studio_content=empty_studio||'{"activities":[{"id":"a","name":"Concert","date":"2099-01-01","start":"22:00","artistIds":[]}]}'::jsonb,
      status='published' where id=event_id;
    raise exception 'Out-of-range activity accepted';
  exception when invalid_parameter_value then null; end;
  if not public.org09_media_referenced(jsonb_build_object('coverPath',missing_path),missing_path) then
    raise exception 'Reference check failed';
  end if;
  update public.events set studio_content=empty_studio,image_url='https://example.invalid/cover.webp',status='published'
    where id=event_id;
  perform set_config('request.jwt.claims',json_build_object('sub',outsider,'role','authenticated')::text,true);
  set local role authenticated;
  if not exists(select 1 from public.events where id=event_id and status='published') then
    raise exception 'Published event unavailable';
  end if;
  reset role;
end $$;
select 'ORG09 synthetic rollback checks passed' as result;
rollback;
