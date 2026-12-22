-- Run on Test only. The inner exception rolls back every synthetic fixture.
-- No payment provider is called and no historical row is changed.
do $test$
declare
  owner0 uuid:=gen_random_uuid(); buyer0 uuid:=gen_random_uuid();
  owner_sid uuid:=gen_random_uuid(); buyer_sid uuid:=gen_random_uuid();
  org0 uuid:=gen_random_uuid(); org1 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid();
  free0 uuid:=gen_random_uuid(); paid0 uuid:=gen_random_uuid(); pass0 uuid:=gen_random_uuid();
  tiny0 uuid:=gen_random_uuid(); soon0 uuid:=gen_random_uuid(); stop0 uuid:=gen_random_uuid();
  paid_intent uuid:=gen_random_uuid();
  sim0 uuid:=gen_random_uuid(); sim1 uuid:=gen_random_uuid(); sim2 uuid:=gen_random_uuid();
  intent uuid:=gen_random_uuid(); q jsonb; a jsonb; b jsonb; v timestamptz;
  starts timestamptz:=date_trunc('day',now())+interval '10 days 10 hours';
  cfg jsonb:=org10.default_config();
begin
  begin
    insert into auth.users(id,email,raw_user_meta_data) values
      (owner0,'org10-owner-'||owner0||'@example.invalid','{"name":"ORG10 Test"}'),
      (buyer0,'org10-buyer-'||buyer0||'@example.invalid','{"name":"ORG10 Test"}');
    update public.profiles set role='organizer' where id in (owner0,buyer0);
    insert into auth.sessions(id,user_id) values(owner_sid,owner0),(buyer_sid,buyer0);
    insert into public.organizers(id,user_id,name,is_approved) values(org0,owner0,'ORG10 Test',true);
    insert into public.organizers(id,user_id,name,is_approved) values(org1,buyer0,'Autre ORG10 Test',true);
    insert into public.events(id,organizer_id,title,category,event_date,event_time,start_at,end_at,timezone,location_name,status)
      values(ev,org0,'ORG10 Test','concerts',(starts at time zone 'Africa/Abidjan')::date,'10:00',
        starts,starts+interval '2 days','Africa/Abidjan','Test','draft');
    insert into public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,org10_config) values
      (free0,ev,'Gratuit',0,5,5,cfg||'{"style":"free"}'),
      (paid0,ev,'Standard',10000,5,5,cfg),
      (pass0,ev,'Pass',10000,5,5,cfg||'{"access":"full"}'),
      (tiny0,ev,'Arrondi',25,10,1,cfg),
      (soon0,ev,'Bientôt',100,5,5,cfg||jsonb_build_object('saleStart',now()+interval '1 day')),
      (stop0,ev,'Suspendu',100,5,5,cfg||'{"suspended":true}');
    perform set_config('role','anon',true);
    if exists(select from public.ticket_types where event_id=ev) then raise exception 'Brouillon public'; end if;
    perform set_config('role','postgres',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer0,'role','authenticated','session_id',buyer_sid)::text,true);
    perform set_config('request.jwt.claim.sub',buyer0::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    perform set_config('role','authenticated',true);
    if exists(select from public.ticket_types where event_id=ev) then raise exception 'Brouillon interorganisateur'; end if;
    perform set_config('role','postgres',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',owner0,'role','authenticated','session_id',owner_sid)::text,true);
    perform set_config('request.jwt.claim.sub',owner0::text,true);
    perform set_config('role','authenticated',true);
    if (select count(*) from public.ticket_types where event_id=ev)<>6 then raise exception 'Brouillon propriétaire inaccessible'; end if;
    perform set_config('role','postgres',true);
    update public.events set status='published' where id=ev;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',owner0,'role','authenticated','session_id',owner_sid)::text,true);
    perform set_config('request.jwt.claim.sub',owner0::text,true);
    perform set_config('request.jwt.claim.role','authenticated',true);
    select updated_at into v from public.events where id=ev;
    perform public.org10_save_ticketing(ev,v,jsonb_build_array(
      jsonb_build_object('id',free0,'name','Gratuit','price',0,'stock_total',5,'config',cfg||'{"style":"free"}'),
      jsonb_build_object('id',paid0,'name','Standard','price',10000,'stock_total',5,'config',cfg),
      jsonb_build_object('id',pass0,'name','Pass','price',10000,'stock_total',5,'config',cfg||'{"access":"full"}'),
      jsonb_build_object('id',tiny0,'name','Arrondi','price',25,'stock_total',10,'config',cfg),
      jsonb_build_object('id',soon0,'name','Bientôt','price',100,'stock_total',5,'config',cfg||jsonb_build_object('saleStart',now()+interval '1 day')),
      jsonb_build_object('id',stop0,'name','Suspendu','price',100,'stock_total',5,'config',cfg||'{"suspended":true}')
    ),'{"global":3,"daily":{},"purchaseLimit":10}');
    if jsonb_array_length(public.org10_admin_stats(ev))<>6 then raise exception 'Statistiques incomplètes'; end if;
    if public.org10_min_price((select e from public.events e where id=ev)) is distinct from 0
      or has_function_privilege('anon','public.org10_free_order(uuid,jsonb,uuid,boolean)','execute')
      or has_schema_privilege('authenticated','org10','usage') then raise exception 'Accès ou tarif public incorrect'; end if;
    q:=public.org10_quote(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1),jsonb_build_object('id',free0,'quantity',1)));
    if (q->>'total')::int<>10200 or (q->>'organizerNet')::int<>9200 or (q->>'loogaGross')::int<>1000
      then raise exception 'Tarification incorrecte'; end if;
    q:=public.org10_quote(ev,jsonb_build_array(jsonb_build_object('id',tiny0,'quantity',1)));
    if (q->>'buyerFee')::int<>1 or (q->>'commission')::int<>2 then raise exception 'Arrondi incorrect'; end if;
    q:=public.org10_public_offers(array[ev]);
    if not exists(select from jsonb_array_elements(q->ev::text) x where x->>'id'=tiny0::text and x->>'state'='low')
      or not exists(select from jsonb_array_elements(q->ev::text) x where x->>'id'=soon0::text and x->>'state'='soon')
      or not exists(select from jsonb_array_elements(q->ev::text) x where x->>'id'=stop0::text and x->>'state'='suspended')
      then raise exception 'États de vente incorrects'; end if;
    begin
      perform public.org10_quote(ev,jsonb_build_array(jsonb_build_object('id',pass0,'quantity',1)));
      raise exception 'Pass non contrôlé accepté';
    exception when check_violation then null; end;
    begin
      perform public.org10_quote(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1,'price',1)));
      raise exception 'Prix fourni par le client accepté';
    exception when invalid_parameter_value then null; end;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer0,'role','authenticated','session_id',buyer_sid)::text,true);
    perform set_config('request.jwt.claim.sub',buyer0::text,true);
    begin
      perform public.org10_admin_stats(ev);
      raise exception 'Statistiques interorganisateur accessibles';
    exception when insufficient_privilege then null; end;
    begin
      perform public.org10_save_ticketing(ev,v,'[]','{"global":null,"daily":{},"purchaseLimit":10}');
      raise exception 'Modification interorganisateur acceptée';
    exception when insufficient_privilege then null; end;
    begin
      perform public.org10_free_order(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1)),gen_random_uuid(),true);
      raise exception 'Paiement réel autorisé';
    exception when check_violation then null; end;
    a:=public.org10_free_order(ev,jsonb_build_array(jsonb_build_object('id',free0,'quantity',2)),intent,true);
    b:=public.org10_free_order(ev,jsonb_build_array(jsonb_build_object('id',free0,'quantity',2)),intent,true);
    if a<>b or jsonb_array_length(a->'ticket_ids')<>2 then raise exception 'Idempotence ou groupement invalide'; end if;
    if (select count(distinct qr_code) from public.tickets where id in
      (select ticket_id from org10.reservation_items where reservation_id=intent) and quantity=1)<>2
      then raise exception 'QR ou quantité invalide'; end if;
    begin
      update public.ticket_types set org10_config=cfg||'{"access":"full"}' where id=free0;
      raise exception 'Droits acquis modifiés';
    exception when check_violation then null; end;
    begin
      update public.ticket_types set org10_config=(cfg||'{"style":"free","benefits":["Parking"]}') where id=free0;
      raise exception 'Avantage acquis modifié';
    exception when check_violation then null; end;
    -- Exercise the daily ceiling independently of the global ceiling.
    update public.events set org10_capacity=jsonb_build_object('global',null,'purchaseLimit',10,
      'daily',jsonb_build_object((starts at time zone 'Africa/Abidjan')::date::text,3)) where id=ev;
    begin
      perform public.org10_free_order(ev,jsonb_build_array(jsonb_build_object('id',free0,'quantity',2)),gen_random_uuid(),true);
      raise exception 'Survente acceptée';
    exception when check_violation then null; end;
    begin
      perform public.org10_free_order(ev,jsonb_build_array(jsonb_build_object('id',free0,'quantity',1)),intent,true);
      raise exception 'Réutilisation conflictuelle acceptée';
    exception when insufficient_privilege then null; end;
    a:=public.org10_start_simulation(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1)),sim0);
    b:=public.org10_start_simulation(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1)),sim0);
    if a->>'expiresAt' is distinct from b->>'expiresAt' or a->>'state'<>'pending'
      then raise exception 'Délai renouvelé ou état invalide'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',owner0,'role','authenticated','session_id',owner_sid)::text,true);
    perform set_config('request.jwt.claim.sub',owner0::text,true);
    begin
      perform public.org10_start_simulation(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1)),sim1);
      raise exception 'Capacité de simulation concurrente dépassée';
    exception when check_violation then null; end;
    begin
      perform public.org10_finish_simulation(sim0,'confirmed');
      raise exception 'Simulation d’un tiers accessible';
    exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer0,'role','authenticated','session_id',buyer_sid)::text,true);
    perform set_config('request.jwt.claim.sub',buyer0::text,true);
    update org10.simulations set expires_at=clock_timestamp()-interval '1 second' where id=sim0;
    a:=public.org10_finish_simulation(sim0,'confirmed');
    if a->>'state'<>'expired' then raise exception 'Confirmation tardive acceptée'; end if;
    a:=public.org10_start_simulation(ev,jsonb_build_array(jsonb_build_object('id',paid0,'quantity',1)),sim2);
    a:=public.org10_finish_simulation(sim2,'failed');
    if a->>'state'<>'failed' then raise exception 'Échec non libéré'; end if;
    update public.events set org10_capacity='{"global":3,"daily":{},"purchaseLimit":10}' where id=ev;
    -- Database-only checkout rehearsal. No provider is called. Every row,
    -- including the pending payment, is rolled back by the test exception.
    a:=public.checkout_once(buyer0,ev,paid0,1,paid_intent);
    b:=public.checkout_once(buyer0,ev,paid0,1,paid_intent);
    if (a->>'amount')::int<>10200 or a->>'ticket_id' is distinct from b->>'ticket_id'
      then raise exception 'Réservation payante simulée incorrecte'; end if;
    begin
      perform public.checkout_once(buyer0,ev,paid0,1,gen_random_uuid());
      raise exception 'Capacité avec réservation temporaire dépassée';
    exception when check_violation then null; end;
    begin
      update public.ticket_types set price=1 where id=paid0;
      raise exception 'Prix modifié pendant une réservation';
    exception when check_violation then null; end;
    raise exception using errcode='P0002',message='ORG10_TEST_ROLLBACK';
  exception when no_data_found then
    if sqlerrm<>'ORG10_TEST_ROLLBACK' then raise; end if;
  end;
end $test$;
