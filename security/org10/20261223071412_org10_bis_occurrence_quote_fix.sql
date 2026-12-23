-- Correct the ticket alias in the occurrence capacity query.
set local lock_timeout='3s';
set local statement_timeout='30s';

create or replace function org10.quote_core(p_event uuid,p_items jsonb,p_occurrence uuid,p_prepare boolean)
returns jsonb language plpgsql stable set search_path=pg_catalog as $$
declare e public.events; t public.ticket_types; o org10.occurrences; item jsonb; lines jsonb:='[]';
  ids uuid[]:='{}'; tid uuid; qty int; n int:=0; base bigint:=0; buyer bigint:=0; commission bigint:=0;
  ub bigint; uc bigint; c jsonb; d date; days0 date[]; requested jsonb:='{}'; cap bigint; used bigint;
  now0 timestamptz:=statement_timestamp();
begin
  select ev.* into e from public.events ev join public.organizers org on org.id=ev.organizer_id
    where ev.id=p_event and ev.status='published' and org.is_approved and not org.is_suspended;
  if not found then raise insufficient_privilege; end if;
  if p_occurrence is null then
    if e.end_at is null or e.end_at<=now0 then raise check_violation; end if;
  else
    select * into o from org10.occurrences where id=p_occurrence and event_id=e.id;
    if not found or o.state<>'open' or o.starts_at<=now0 then raise check_violation; end if;
  end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 100
    then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    if jsonb_typeof(item)<>'object' or (select count(*) from jsonb_object_keys(item))<>2
      or not(item ? 'id' and item ? 'quantity')
      or coalesce(item->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,2}$' then raise invalid_parameter_value; end if;
    tid:=(item->>'id')::uuid; qty:=(item->>'quantity')::int;
    if tid=any(ids) then raise invalid_parameter_value; end if;
    ids:=array_append(ids,tid);
    select * into strict t from public.ticket_types where id=tid and event_id=e.id;
    c:=coalesce(t.org10_config,org10.default_config());
    if not t.is_active or (c->>'suspended')::boolean or t.price<0
      or t.price::bigint+round(t.price::numeric*0.02)>2147483647
      or (c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz)
      or (c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz)
      or (not p_prepare and (c->>'access'<>'classic' or c->>'entry'<>'single'))
      or t.org10_occurrence_id is distinct from p_occurrence
      or (c->>'access'='occurrence' and p_occurrence is null)
      or qty>coalesce((c->>'purchaseLimit')::int,10) or qty>org10.available(e,t)
      then raise check_violation using message='Catégorie ou quantité indisponible'; end if;
    days0:=org10.right_days(e,t);
    if cardinality(days0)=0 then raise check_violation; end if;
    foreach d in array days0 loop
      requested:=jsonb_set(requested,array[d::text],to_jsonb(coalesce((requested->>d::text)::bigint,0)+qty));
    end loop;
    n:=n+qty; base:=base+t.price::bigint*qty;
    ub:=round(t.price::numeric*0.02)::bigint; uc:=round(t.price::numeric*0.08)::bigint;
    buyer:=buyer+ub*qty; commission:=commission+uc*qty;
    lines:=lines||jsonb_build_array(jsonb_build_object('id',tid,'quantity',qty,'unitPrice',t.price,
      'buyerFee',ub*qty,'commission',uc*qty,'days',to_jsonb(days0),'rights',org10.rights(e,t)));
  end loop;
  if n>coalesce((e.org10_capacity->>'purchaseLimit')::int,10) or base+buyer>2147483647 then raise check_violation; end if;
  cap:=(e.org10_capacity->>'global')::bigint;
  if cap is not null and org10.usage(e)+n>cap then raise check_violation using message='Capacité globale épuisée'; end if;
  for d in select key::date from jsonb_each(requested) loop
    cap:=(e.org10_capacity->'daily'->>d::text)::bigint;
    if cap is not null and org10.usage(e,d)+(requested->>d::text)::bigint>cap
      then raise check_violation using message='Capacité journalière épuisée'; end if;
  end loop;
  if p_occurrence is not null then
    select coalesce(sum(tk.quantity),0) into used from public.tickets tk join public.ticket_types tt on tt.id=tk.ticket_type_id
      where tt.org10_occurrence_id=p_occurrence and tk.status in ('pending','valid','used');
    select used+coalesce(sum(i.quantity),0) into used from org10.hold_items i join org10.holds h on h.id=i.hold_id
      where h.occurrence_id=p_occurrence and h.state='active' and h.expires_at>statement_timestamp();
    if used+n>o.capacity then raise check_violation using message='Capacité d’occurrence épuisée'; end if;
  end if;
  return jsonb_build_object('lines',lines,'count',n,'base',base,'buyerFee',buyer,'commission',commission,
    'organizerNet',base-commission,'total',base+buyer,'loogaGross',buyer+commission);
end $$;
revoke all on function org10.quote_core(uuid,jsonb,uuid,boolean) from public,anon,authenticated,service_role;
