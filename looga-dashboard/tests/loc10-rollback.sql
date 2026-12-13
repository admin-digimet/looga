-- Supabase Test only. Run the entire transaction, including ROLLBACK.
begin;
do $$
declare e public.events%rowtype; actor uuid; holder uuid:=gen_random_uuid();
begin
insert into public.events(organizer_id,title,category,event_date,event_time,location_name,status)
select organizer_id,'LOC10 test',category,current_date+10,'19:00','Test','draft' from public.events limit 1 returning * into strict e;
select user_id into strict actor from public.organizers where id=e.organizer_id;
begin
perform public.loc10_set_event_location(gen_random_uuid(),e.id,e.updated_at,true,'Abidjan','Secret',null,null,5,-4);
raise exception 'ownership bypass';
exception when insufficient_privilege then null;end;
perform public.loc10_set_event_location(actor,e.id,e.updated_at,true,'Abidjan','Secret','Adresse',null,5,-4);
begin
perform public.loc10_set_event_location(actor,e.id,e.updated_at,false,'Abidjan','Secret',null,null,5,-4);
raise exception 'stale write';
exception when serialization_failure then null;end;
if not exists(select from public.events where id=e.id and is_location_secret and location_name='Lieu tenu secret' and latitude is null and longitude is null and location_address is null and location_url is null) then raise exception 'public leak';end if;
perform set_config('request.jwt.claims',json_build_object('sub',gen_random_uuid())::text,true);
set local role authenticated;
if exists(select from public.event_private_locations where event_id=e.id) then raise exception 'outsider';end if;
perform set_config('request.jwt.claims',json_build_object('sub',actor)::text,true);
if not exists(select from public.event_private_locations where event_id=e.id and location_name='Secret') then raise exception 'owner';end if;
reset role;
update public.events set status='published' where id=e.id;
insert into public.ticket_types(event_id,name,price,stock_total,stock_remaining) values(e.id,'test',0,1,1);
insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data) values(holder,holder::text||'@example.invalid','{}','{}');
insert into public.tickets(user_id,event_id,ticket_type_id,ticket_number,qr_code,total_price,status)
select holder,e.id,tt.id,gen_random_uuid()::text,gen_random_uuid()::text,0,'valid' from public.ticket_types tt where tt.event_id=e.id limit 1;
perform set_config('request.jwt.claims',json_build_object('sub',(select user_id from public.tickets where event_id=e.id))::text,true);
set local role authenticated;
if not exists(select from public.event_private_locations where event_id=e.id) then raise exception 'ticket';end if;
reset role;
update public.tickets set status='used' where event_id=e.id;
set local role authenticated;
if not exists(select from public.event_private_locations where event_id=e.id) then raise exception 'used';end if;
reset role;
update public.tickets set status='cancelled' where event_id=e.id;
set local role authenticated;
if exists(select from public.event_private_locations where event_id=e.id) then raise exception 'revoked';end if;
reset role;
update public.tickets set status='valid' where event_id=e.id;
update public.events set status='cancelled' where id=e.id;
set local role authenticated;
if exists(select from public.event_private_locations where event_id=e.id) then raise exception 'cancelled';end if;
reset role;
end $$;
select 'ok' as result;
rollback;
