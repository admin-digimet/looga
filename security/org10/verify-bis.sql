-- Supabase Test only. All synthetic data, including settings, is rolled back.
do $test$
declare owner0 uuid:=gen_random_uuid(); buyers uuid[]:=array[]::uuid[]; sessions uuid[]:=array[]::uuid[];
  org0 uuid:=gen_random_uuid(); ev uuid:=gen_random_uuid(); ids uuid[]:=array[]::uuid[];
  cfg jsonb:=org10.default_config(); cap jsonb; start0 timestamptz; end0 timestamptz;
  d1 date; d2 date; d3 date; i int; h uuid; a jsonb; b jsonb; occ1 uuid; occ2 uuid;
  freehold uuid; ticket_ids0 uuid[]; owner_sid uuid:=gen_random_uuid(); before_fin bigint;
  type8 uuid:=gen_random_uuid(); other_owner uuid:=gen_random_uuid(); other_sid uuid:=gen_random_uuid();
begin
  begin
    start0:=date_trunc('day',now())+interval '10 days 10 hours';
    end0:=start0+interval '2 days 2 hours';
    d1:=(start0 at time zone 'Africa/Abidjan')::date; d2:=d1+1; d3:=d1+2;
    insert into auth.users(id,email,raw_user_meta_data) values
      (owner0,'org10bis-owner-'||owner0||'@example.invalid','{"name":"ORG10 BIS Test"}');
    update public.profiles set role='organizer' where id=owner0;
    insert into auth.sessions(id,user_id) values(owner_sid,owner0);
    insert into auth.users(id,email,raw_user_meta_data) values
      (other_owner,'org10bis-other-'||other_owner||'@example.invalid','{"name":"ORG10 BIS Test"}');
    update public.profiles set role='organizer' where id=other_owner;
    insert into auth.sessions(id,user_id) values(other_sid,other_owner);
    insert into public.organizers(id,user_id,name,is_approved) values(gen_random_uuid(),other_owner,'ORG10 BIS Other',true);
    if has_table_privilege('authenticated','org10.holds','SELECT')
      or has_function_privilege('authenticated','org10.hold_core(uuid,uuid,jsonb,uuid,uuid,boolean)','EXECUTE')
      or has_function_privilege('anon','public.org10_start_hold(uuid,jsonb,uuid,boolean,uuid)','EXECUTE')
      then raise exception 'Privilèges privés exposés'; end if;
    for i in 1..6 loop
      buyers:=array_append(buyers,gen_random_uuid()); sessions:=array_append(sessions,gen_random_uuid());
      insert into auth.users(id,email,raw_user_meta_data) values
        (buyers[i],'org10bis-buyer-'||buyers[i]||'@example.invalid','{"name":"ORG10 BIS Test"}');
      insert into auth.sessions(id,user_id) values(sessions[i],buyers[i]);
    end loop;
    insert into public.organizers(id,user_id,name,is_approved) values(org0,owner0,'ORG10 BIS Test',true);
    cap:=jsonb_build_object('global',8,'purchaseLimit',10,'daily',
      jsonb_build_object(d1::text,3,d2::text,4,d3::text,2));
    insert into public.events(id,organizer_id,title,category,event_date,event_time,start_at,end_at,timezone,location_name,status,org10_capacity)
      values(ev,org0,'ORG10 BIS Test','concerts',d1,'10:00',start0,end0,'Africa/Abidjan','Test','draft',cap);
    for i in 1..7 loop ids:=array_append(ids,gen_random_uuid()); end loop;
    insert into public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,org10_config) values
      (ids[1],ev,'Jour',10000,10,10,cfg||jsonb_build_object('access','day','days',jsonb_build_array(d1))),
      (ids[2],ev,'Pass',10000,10,10,cfg||jsonb_build_object('access','custom','days',jsonb_build_array(d1,d2))),
      (ids[3],ev,'Intégral',10000,10,10,cfg||'{"access":"full"}'),
      (ids[4],ev,'Jour deux',10000,10,10,cfg||jsonb_build_object('access','day','days',jsonb_build_array(d2))),
      (ids[5],ev,'Jour trois',10000,10,10,cfg||jsonb_build_object('access','day','days',jsonb_build_array(d3))),
      (ids[6],ev,'Gratuit',0,10,10,cfg||'{"style":"free"}'),
      (ids[7],ev,'Occurrence A',10000,10,10,cfg||'{"access":"occurrence"}');
    update public.events set status='published' where id=ev;
    update org10.runtime_settings set holds_enabled=true;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',other_owner,'role','authenticated','session_id',other_sid)::text,true);
    perform set_config('request.jwt.claim.sub',other_owner::text,true);
    begin
      perform public.org10_admin_capacity(ev);
      raise exception 'Capacité d’un autre organisateur exposée';
    exception when insufficient_privilege then null; end;
    begin
      perform public.org10_admin_occurrences(ev);
      raise exception 'Occurrences d’un autre organisateur exposées';
    exception when insufficient_privilege then null; end;
    begin
      perform public.org10_save_occurrence(ev,null,null,start0,start0+interval '1 hour',2,'open','{}');
      raise exception 'Écriture interorganisateurs acceptée';
    exception when insufficient_privilege then null; end;
    select count(*) into before_fin from public.payments p join public.tickets t on t.id=p.ticket_id where t.event_id=ev;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',owner0,'role','authenticated','session_id',owner_sid)::text,true);
    perform set_config('request.jwt.claim.sub',owner0::text,true);
    occ1:=(public.org10_save_occurrence(ev,null,null,start0,start0+interval '1 hour',2,'open',array[ids[7]])->>'id')::uuid;
    begin
      perform public.org10_save_occurrence(ev,null,null,now()-interval '2 days',now()-interval '1 day',1,'open','{}');
      raise exception 'Occurrence passée acceptée';
    exception when invalid_parameter_value or check_violation then null; end;
    a:=org10.hold_core(buyers[1],ev,jsonb_build_array(jsonb_build_object('id',ids[1],'quantity',2)),null,gen_random_uuid(),true);
    if (a->'quote'->>'total')::int<>20400 then raise exception 'Tarif incorrect'; end if;
    h:=(a->>'reservation_id')::uuid;
    b:=org10.hold_core(buyers[1],ev,jsonb_build_array(jsonb_build_object('id',ids[1],'quantity',2)),null,h,true);
    if b->>'reservation_id'<>h::text or b->>'expiresAt'<>a->>'expiresAt' then raise exception 'Idempotence incorrecte'; end if;
    begin
      perform org10.hold_core(buyers[2],ev,jsonb_build_array(jsonb_build_object('id',ids[2],'quantity',2)),null,gen_random_uuid(),true);
      raise exception 'Dépassement jour 1 accepté';
    exception when check_violation then null; end;
    perform org10.hold_core(buyers[2],ev,jsonb_build_array(jsonb_build_object('id',ids[2],'quantity',1)),null,gen_random_uuid(),true);
    perform org10.hold_core(buyers[3],ev,jsonb_build_array(jsonb_build_object('id',ids[4],'quantity',3)),null,gen_random_uuid(),true);
    perform org10.hold_core(buyers[4],ev,jsonb_build_array(jsonb_build_object('id',ids[5],'quantity',2)),null,gen_random_uuid(),true);
    if org10.usage((select e from public.events e where id=ev),d1)<>3
      or org10.usage((select e from public.events e where id=ev),d2)<>4
      or org10.usage((select e from public.events e where id=ev),d3)<>2
      or org10.usage((select e from public.events e where id=ev))<>8
      then raise exception 'Consommation journalière incorrecte'; end if;
    begin
      update public.events set org10_capacity=cap||'{"global":7}' where id=ev;
      raise exception 'Capacité globale inférieure aux engagements';
    exception when check_violation then null; end;
    begin
      update public.events set org10_capacity=jsonb_set(cap,array['daily',d1::text],'2') where id=ev;
      raise exception 'Capacité journalière inférieure aux engagements';
    exception when check_violation then null; end;
    begin
      update public.ticket_types set stock_total=1 where id=ids[1];
      raise exception 'Stock inférieur aux réservations';
    exception when check_violation then null; end;
    begin
      update public.ticket_types set price=1 where id=ids[1];
      raise exception 'Prix modifié pendant une réservation';
    exception when check_violation then null; end;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[5],'role','authenticated','session_id',sessions[5])::text,true);
    perform set_config('request.jwt.claim.sub',buyers[5]::text,true);
    begin
      perform public.org10_finish_hold(h,'cancelled');
      raise exception 'Réservation d’un tiers accessible';
    exception when insufficient_privilege then null; end;
    begin
      perform public.org10_start_hold(ev,jsonb_build_array(jsonb_build_object('id',ids[3],'quantity',1)),gen_random_uuid(),true);
      raise exception 'Pass avancé vendu publiquement';
    exception when check_violation then null; end;
    begin
      perform public.org10_start_hold(ev,jsonb_build_array(jsonb_build_object('id',ids[6],'quantity',1,'price',0)),gen_random_uuid(),true);
      raise exception 'Prix client accepté';
    exception when invalid_parameter_value then null; end;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[1],'role','authenticated','session_id',sessions[1])::text,true);
    perform set_config('request.jwt.claim.sub',buyers[1]::text,true);
    a:=public.org10_finish_hold(h,'cancelled');
    if a->>'state'<>'cancelled' or public.org10_finish_hold(h,'confirmed_sim')->>'state'<>'cancelled'
      then raise exception 'Annulation non atomique'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[2],'role','authenticated','session_id',sessions[2])::text,true);
    perform set_config('request.jwt.claim.sub',buyers[2]::text,true);
    update org10.holds set created_at=clock_timestamp()-interval '11 minutes',expires_at=clock_timestamp()-interval '1 second'
      where actor=buyers[2] and event_id=ev;
    select id into h from org10.holds where actor=buyers[2] and event_id=ev;
    if public.org10_finish_hold(h,'confirmed_sim')->>'state'<>'expired' then raise exception 'Résultat tardif accepté'; end if;
    for i in 3..4 loop
      perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[i],'role','authenticated','session_id',sessions[i])::text,true);
      perform set_config('request.jwt.claim.sub',buyers[i]::text,true);
      select id into h from org10.holds where actor=buyers[i] and event_id=ev;
      a:=public.org10_finish_hold(h,case when i=3 then 'failed' else 'confirmed_sim' end);
      if a->>'state' is distinct from (case when i=3 then 'failed' else 'confirmed_sim' end)
        then raise exception 'Transition incorrecte'; end if;
    end loop;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[5],'role','authenticated','session_id',sessions[5])::text,true);
    perform set_config('request.jwt.claim.sub',buyers[5]::text,true);
    freehold:=gen_random_uuid();
    perform public.org10_start_hold(ev,jsonb_build_array(jsonb_build_object('id',ids[6],'quantity',2)),freehold,true);
    a:=public.org10_confirm_free_hold(freehold); b:=public.org10_confirm_free_hold(freehold);
    if a<>b then raise exception 'Émission non idempotente'; end if;
    select array_agg(x::uuid) into ticket_ids0 from jsonb_array_elements_text(a->'ticket_ids') x;
    if cardinality(ticket_ids0)<>2 or (select count(distinct qr_code) from public.tickets where id=any(ticket_ids0) and quantity=1)<>2
      or (select count(*) from org10.ticket_entitlements where ticket_id=any(ticket_ids0))<>2
      or (public.org10_my_ticket_details(ticket_ids0)->(ticket_ids0[1]::text)->>'reservationId')<>freehold::text
      then raise exception 'Billets individuels ou regroupement incorrects'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',buyers[6],'role','authenticated','session_id',sessions[6])::text,true);
    perform set_config('request.jwt.claim.sub',buyers[6]::text,true);
    if public.org10_my_ticket_details(ticket_ids0)<>'{}' then raise exception 'Billets d’un tiers exposés'; end if;
    perform set_config('request.jwt.claims',jsonb_build_object('sub',owner0,'role','authenticated','session_id',owner_sid)::text,true);
    perform set_config('request.jwt.claim.sub',owner0::text,true);
    update public.events set org10_capacity=jsonb_build_object('global',10,'purchaseLimit',10,'daily',
      jsonb_build_object(d1::text,5,d2::text,5,d3::text,4)) where id=ev;
    insert into public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,org10_config)
      values(type8,ev,'Occurrence B',12000,10,10,cfg||'{"access":"occurrence"}');
    occ2:=(public.org10_save_occurrence(ev,null,null,start0+interval '1 day',start0+interval '1 day 1 hour',2,'open',array[type8])->>'id')::uuid;
    if public.org10_next_occurrences(array[ev])->(ev::text)->>'id'<>occ1::text
      then raise exception 'Prochaine occurrence incorrecte'; end if;
    perform org10.hold_core(buyers[1],ev,jsonb_build_array(jsonb_build_object('id',ids[7],'quantity',2)),occ1,gen_random_uuid(),true);
    perform org10.hold_core(buyers[2],ev,jsonb_build_array(jsonb_build_object('id',type8,'quantity',2)),occ2,gen_random_uuid(),true);
    if org10.usage((select e from public.events e where id=ev),d1)<>4
      then raise exception 'Occurrence absente de la capacité journalière'; end if;
    begin
      perform org10.hold_core(buyers[3],ev,jsonb_build_array(jsonb_build_object('id',ids[1],'quantity',2)),null,gen_random_uuid(),true);
      raise exception 'Conflit occurrence et pass accepté';
    exception when check_violation then null; end;
    begin
      update public.events set org10_capacity=jsonb_set(org10_capacity,'{global}','5') where id=ev;
      raise exception 'Capacité globale inférieure aux occurrences';
    exception when check_violation then null; end;
    begin
      perform public.org10_save_occurrence(ev,occ1,(select version from org10.occurrences where id=occ1),
        start0,start0+interval '1 hour',2,'cancelled',array[ids[7]]);
      raise exception 'Occurrence engagée annulée';
    exception when check_violation then null; end;
    begin
      perform org10.hold_core(buyers[3],ev,jsonb_build_array(jsonb_build_object('id',ids[7],'quantity',1),
        jsonb_build_object('id',type8,'quantity',1)),occ1,gen_random_uuid(),true);
      raise exception 'Occurrences mélangées';
    exception when check_violation then null; end;
    begin
      perform public.org10_save_occurrence(ev,occ1,(select version from org10.occurrences where id=occ1),
        start0+interval '1 minute',start0+interval '1 hour',2,'open',array[ids[7]]);
      raise exception 'Occurrence engagée déplacée';
    exception when check_violation then null; end;
    if (select count(*) from public.payments p join public.tickets t on t.id=p.ticket_id where t.event_id=ev)<>before_fin
      then raise exception 'Écriture financière inattendue'; end if;
    raise exception using errcode='P0002',message='ORG10_BIS_ROLLBACK';
  exception when no_data_found then
    if sqlerrm<>'ORG10_BIS_ROLLBACK' then raise; end if;
  end;
end $test$;
