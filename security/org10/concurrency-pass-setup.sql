-- Test only, after concurrency-setup.sql. The same synthetic UUID is required.
do $$
declare r uuid:='__RUN__'; ev uuid:=md5(r::text||':event')::uuid;
  a timestamptz; d date; cfg jsonb:=org10.default_config();
begin
  select start_at into strict a from public.events where id=ev and title='ORG10 BIS '||r;
  d:=(a at time zone 'Africa/Abidjan')::date;
  update public.events set end_at=a+interval '1 day 2 hours',org10_capacity=jsonb_build_object(
    'global',4,'purchaseLimit',10,'daily',jsonb_build_object(d::text,2,(d+1)::text,2)) where id=ev;
  insert into public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,org10_config) values
    (md5(r::text||':day')::uuid,ev,'Jour',10000,2,2,cfg||jsonb_build_object('access','day','days',jsonb_build_array(d))),
    (md5(r::text||':pass')::uuid,ev,'Pass',10000,2,2,cfg||jsonb_build_object('access','custom','days',jsonb_build_array(d,d+1)));
end $$;
