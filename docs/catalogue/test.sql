-- Supabase Test only. Synthetic identities and simulated request context. No external calls.
begin;
set local lock_timeout='3s';
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); o uuid; e uuid;
begin
insert into auth.users(id,email,raw_user_meta_data) values(a,a::text||'@example.invalid','{}'),(b,b::text||'@example.invalid','{}');
update public.profiles set role='organizer' where id=a;
insert into public.organizers(user_id,name,is_approved) values(a,'CAT lab',true) returning id into o;
insert into public.events(organizer_id,title,category,location_name,city,start_at,end_at,status,timezone)
values(o,'CAT lab','soirees','Lab','Abidjan',now()+interval '1 day',now()+interval '2 days','published','Africa/Abidjan') returning id into e;
update public.events set category='festival',city='Assinie' where id=e;
if not exists(select from public.events where id=e and category='festival' and city='Assinie') then raise exception 'filter';end if;
update public.events set category='theatre',city='Grand-Bassam' where id=e;
begin update public.events set category='invalid' where id=e;raise exception 'invalid category accepted';exception when check_violation then null;end;
begin update public.events set city='invalid' where id=e;raise exception 'invalid city accepted';exception when check_violation then null;end;
update public.events set latitude=5.32,longitude=-4.01 where id=e;
if not exists(select from public.events where id=e and latitude=5.32 and longitude=-4.01) then raise exception 'gps';end if;
begin update public.events set is_location_secret=true,location_name='Lieu tenu secret' where id=e;raise exception 'secret gps';exception when check_violation then null;end;
set local role authenticated;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',a)::text,true);
insert into public.favorites(user_id,event_id) values(a,e) on conflict(user_id,event_id) do nothing;
insert into public.favorites(user_id,event_id) values(a,e) on conflict(user_id,event_id) do nothing;
insert into public.catalog_preferences(user_id,cities) values(a,array['Assinie']);
insert into public.catalog_preferences(user_id,categories) values(a,array['concerts']) on conflict(user_id) do update set categories=excluded.categories;
if not exists(select from public.catalog_preferences where cities=array['Assinie'] and categories=array['concerts']) then raise exception 'prefs';end if;
if (select count(*) from public.favorites where event_id=e)<>1 then raise exception 'duplicate';end if;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',b)::text,true);
if exists(select from public.favorites where event_id=e) then raise exception 'cross read';end if;
if exists(select from public.catalog_preferences where user_id=a) then raise exception 'prefs leak';end if;
begin insert into public.catalog_preferences(user_id) values(a);raise exception 'prefs forgery';exception when insufficient_privilege then null;end;
delete from public.favorites where event_id=e;
begin insert into public.favorites(user_id,event_id) values(a,e);raise exception 'cross write';exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',a)::text,true);
delete from public.favorites where event_id=e;
if not found then raise exception 'missing favorite';end if;
reset role;
end $$;
select true as catalog_ok;
rollback;
