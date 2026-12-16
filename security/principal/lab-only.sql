-- Only for the disposable PostgreSQL fixture. Never run on hosted data.
do $$declare
  e uuid; tt uuid; u uuid; permitted uuid; protected_ticket uuid; held uuid; sid uuid;
begin
 if current_setting('looga.int_lab',true) is distinct from 'isolated' then raise exception 'Local fixture required';end if;
 select id into strict u from public.profiles where id='00000000-0000-4000-8000-000000000002';
 insert into public.events(organizer_id,title,category,start_at,end_at,location_name,status)
 select id,'Local','concerts',now()-interval '1 hour',now()+interval '1 hour','Lab','published'
 from public.organizers where user_id='00000000-0000-4000-8000-000000000001' returning id into strict e;
 insert into public.ticket_types(event_id,name,price,stock_total,stock_remaining) values(e,'Paid',100,20,20) returning id into tt;
 permitted:=gen_random_uuid();protected_ticket:=gen_random_uuid();held:=gen_random_uuid();
 insert into public.tickets(id,user_id,event_id,ticket_type_id,ticket_number,qr_code,total_price,created_at,reservation_id)
 select t,u,e,tt,t::text,t::text,100,now()-interval '1 hour',case when t=held then gen_random_uuid() end
 from unnest(array[permitted,protected_ticket,held]) t;
 insert into org04.decisions(kind,target) values('absence_verified',permitted),('absence_verified',held);
 if public.expire_stale_pending_tickets(30)<>1 then raise exception 'Unexpected expiry count';end if;
 if (select status from public.tickets where id=permitted)<>'cancelled'
 or (select count(*) from public.tickets where id in (protected_ticket,held) and status='pending')<>2
 or public.expire_stale_pending_tickets(30)<>0 then raise exception 'Expiry protection';end if;
 insert into public.ticket_types(event_id,name,price,stock_total,stock_remaining) values(e,'Free',0,10,10) returning id into tt;
 insert into auth.sessions(id,user_id) values(gen_random_uuid(),u) returning id into sid;
 perform set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',u,'session_id',sid)::text,true);
 set local role authenticated;
 perform public.free_once(e,tt,1,gen_random_uuid());
 reset role;
 if (select count(*) from public.tickets where ticket_type_id=tt and status='valid')<>1 then raise exception 'Free admission';end if;
end $$;
