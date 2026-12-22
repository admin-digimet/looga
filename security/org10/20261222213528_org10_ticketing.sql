-- Additive ORG10 extension. Existing tickets, payment functions and financial
-- guards remain unchanged. Apply to Test first. No historical backfill.
set local lock_timeout = '3s';
set local statement_timeout = '30s';

create schema org10;
revoke all on schema org10 from public, anon, authenticated, service_role;
alter default privileges in schema org10 revoke execute on functions from public;

alter table public.ticket_types add column org10_config jsonb;
alter table public.events add column org10_capacity jsonb;

create table org10.reservations (
  id uuid primary key,
  actor uuid not null,
  event_id uuid not null references public.events(id),
  fingerprint text not null,
  created_at timestamptz not null default clock_timestamp()
);
create table org10.reservation_items (
  reservation_id uuid not null references org10.reservations(id),
  ticket_id uuid primary key references public.tickets(id)
);
create table org10.changes (
  id bigint generated always as identity primary key,
  actor uuid not null,
  event_id uuid not null references public.events(id),
  ticket_type_id uuid,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default clock_timestamp()
);
alter table org10.reservations enable row level security;
alter table org10.reservation_items enable row level security;
alter table org10.changes enable row level security;
revoke all on all tables in schema org10 from public, anon, authenticated, service_role;
revoke all on all sequences in schema org10 from public, anon, authenticated, service_role;

create function org10.default_config() returns jsonb language sql immutable
set search_path=pg_catalog as $$
  select '{"style":"standard","benefits":[],"conditions":"","saleStart":null,"saleEnd":null,"purchaseLimit":10,"access":"classic","days":[],"entry":"single","suspended":false}'::jsonb
$$;

create function org10.check_config(c jsonb, e public.events) returns void
language plpgsql set search_path=pg_catalog as $$
declare d jsonb; v text; a timestamptz; b timestamptz; seen text[] := '{}';
begin
  if c is null or jsonb_typeof(c)<>'object'
    or coalesce(c->>'style','') not in ('standard','early','vip','free','custom')
    or coalesce(c->>'access','') not in ('classic','day','custom','full','occurrence')
    or coalesce(c->>'entry','') not in ('single','multiple')
    or jsonb_typeof(c->'benefits') is distinct from 'array'
    or jsonb_typeof(c->'days') is distinct from 'array'
    or jsonb_typeof(c->'suspended') is distinct from 'boolean'
    or jsonb_typeof(c->'conditions') is distinct from 'string'
    or length(c->>'conditions')>1000
    or coalesce(c->>'purchaseLimit','') !~ '^[1-9][0-9]{0,2}$'
    or (c->>'purchaseLimit')::int>100 then raise check_violation using message='Configuration de billet invalide'; end if;
  if jsonb_array_length(c->'benefits')>10 or jsonb_array_length(c->'days')>366 then raise check_violation; end if;
  for d in select value from jsonb_array_elements(c->'benefits') loop
    if jsonb_typeof(d)<>'string' or length(btrim(d#>>'{}')) not between 1 and 100 then raise check_violation; end if;
  end loop;
  for d in select value from jsonb_array_elements(c->'days') loop
    v:=d#>>'{}';
    if jsonb_typeof(d)<>'string' or v !~ '^\d{4}-\d{2}-\d{2}$' or v=any(seen)
      or (v::date)::text<>v or e.start_at is null or e.end_at is null
      or v::date < (e.start_at at time zone e.timezone)::date
      or v::date > (e.end_at at time zone e.timezone)::date then raise check_violation; end if;
    seen:=array_append(seen,v);
  end loop;
  if (c->>'access'='day' and cardinality(seen)<>1)
    or (c->>'access'='custom' and cardinality(seen)<2)
    or (c->>'access' in ('classic','full','occurrence') and cardinality(seen)<>0) then raise check_violation; end if;
  if c->>'saleStart' is not null then a:=(c->>'saleStart')::timestamptz; end if;
  if c->>'saleEnd' is not null then b:=(c->>'saleEnd')::timestamptz; end if;
  if (a is not null and b is not null and a>=b)
    or (e.end_at is not null and (a>=e.end_at or b>e.end_at)) then raise check_violation using message='Période de vente invalide'; end if;
end $$;

create function org10.check_capacity(c jsonb, e public.events) returns void
language plpgsql set search_path=pg_catalog as $$
declare d record; n bigint; total bigint;
begin
  if c is null then return; end if;
  if jsonb_typeof(c)<>'object' or jsonb_typeof(c->'daily') is distinct from 'object'
    or coalesce(c->>'purchaseLimit','') !~ '^[1-9][0-9]{0,2}$'
    or (c->>'purchaseLimit')::int>100
    or (c->>'global' is not null and (c->>'global' !~ '^[1-9][0-9]{0,8}$')) then raise check_violation; end if;
  select coalesce(sum(quantity),0) into total from public.tickets
    where event_id=e.id and status in ('pending','valid','used');
  if c->>'global' is not null and (c->>'global')::bigint<total then raise check_violation using message='Capacité déjà engagée'; end if;
  for d in select * from jsonb_each(c->'daily') loop
    if d.key !~ '^\d{4}-\d{2}-\d{2}$' or (d.key::date)::text<>d.key
      or e.start_at is null or e.end_at is null
      or d.key::date<(e.start_at at time zone e.timezone)::date
      or d.key::date>(e.end_at at time zone e.timezone)::date
      or d.value::text !~ '^[1-9][0-9]{0,8}$'
      or d.value::text::bigint<total then raise check_violation using message='Capacité journalière invalide'; end if;
  end loop;
end $$;

create function org10.event_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
begin
  if new.org10_capacity is not null then perform org10.check_capacity(new.org10_capacity,new); end if;
  if tg_op='UPDATE' and (new.start_at,new.end_at,new.timezone) is distinct from (old.start_at,old.end_at,old.timezone) then
    if exists(select from public.ticket_types where event_id=new.id and org10_config is not null) then
      perform org10.check_config(t.org10_config,new) from public.ticket_types t where t.event_id=new.id and t.org10_config is not null;
    end if;
  end if;
  return new;
end $$;
create trigger org10_event_guard before insert or update of org10_capacity,start_at,end_at,timezone on public.events
for each row execute function org10.event_guard();

create function org10.type_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare e public.events;
begin
  if tg_op='DELETE' then
    if old.org10_config is not null and exists(select from public.tickets where ticket_type_id=old.id) then raise check_violation; end if;
    return old;
  end if;
  if tg_op='UPDATE' and old.org10_config is not null and new.org10_config is null then raise check_violation; end if;
  if new.org10_config is null then return new; end if;
  select * into strict e from public.events where id=new.event_id;
  perform org10.check_config(new.org10_config,e);
  if new.price<0 or (new.org10_config->>'style'='free' and new.price<>0) then raise check_violation; end if;
  if tg_op='UPDATE' and (coalesce(old.org10_config,org10.default_config())->'access',
      coalesce(old.org10_config,org10.default_config())->'days',coalesce(old.org10_config,org10.default_config())->'entry')
    is distinct from (new.org10_config->'access',new.org10_config->'days',new.org10_config->'entry')
    and exists(select from public.tickets where ticket_type_id=old.id) then
    raise check_violation using message='Droits déjà attribués';
  end if;
  return new;
end $$;
create trigger org10_type_guard before insert or update or delete on public.ticket_types
for each row execute function org10.type_guard();

-- The existing ORG04 statement gate serializes all ticket and type writes.
-- This additional guard also covers calls to legacy purchase RPCs.
create function org10.ticket_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare t public.ticket_types; e public.events; c jsonb; used bigint; cap bigint; now0 timestamptz:=clock_timestamp();
begin
  select * into strict t from public.ticket_types where id=new.ticket_type_id and event_id=new.event_id;
  select * into strict e from public.events where id=new.event_id;
  c:=t.org10_config;
  if c is not null then
    if new.quantity<>1 or new.total_price<>t.price or not t.is_active or e.status<>'published'
      or (e.end_at is not null and now0>=e.end_at)
      or (c->>'suspended')::boolean or c->>'access'<>'classic' or c->>'entry'<>'single'
      or (c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz)
      or (c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz)
    then raise check_violation using message='Billet indisponible'; end if;
  end if;
  if e.org10_capacity is not null and new.status in ('pending','valid','used') then
    select coalesce(sum(quantity),0) into used from public.tickets
      where event_id=e.id and status in ('pending','valid','used');
    cap:=(e.org10_capacity->>'global')::bigint;
    if cap is not null and used+new.quantity>cap then raise check_violation using message='Capacité globale épuisée'; end if;
    if exists(select from jsonb_each_text(e.org10_capacity->'daily') d where d.value::bigint<used+new.quantity)
      then raise check_violation using message='Capacité journalière épuisée'; end if;
  end if;
  return new;
end $$;
create trigger org10_ticket_guard before insert on public.tickets for each row execute function org10.ticket_guard();

create function org10.offer(e public.events, t public.ticket_types) returns jsonb
language plpgsql stable set search_path=pg_catalog as $$
declare c jsonb:=coalesce(t.org10_config,org10.default_config()); held bigint; used bigint;
  available bigint; cap bigint; state text; now0 timestamptz:=statement_timestamp();
begin
  select coalesce(sum(quantity),0) into held from public.tickets where ticket_type_id=t.id and status='pending';
  select coalesce(sum(quantity),0) into used from public.tickets
    where event_id=e.id and status in ('pending','valid','used');
  available:=greatest(0,t.stock_remaining-held);
  cap:=(e.org10_capacity->>'global')::bigint;
  if cap is not null then available:=least(available,greatest(0,cap-used)); end if;
  select min(value::bigint) into cap from jsonb_each_text(coalesce(e.org10_capacity->'daily','{}'::jsonb));
  if cap is not null then available:=least(available,greatest(0,cap-used)); end if;
  state:=case
    when e.status<>'published' or not t.is_active or (c->>'suspended')::boolean
      or c->>'access'<>'classic' or c->>'entry'<>'single' then 'suspended'
    when e.end_at is not null and now0>=e.end_at then 'closed'
    when c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz then 'closed'
    when c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz then 'soon'
    when available=0 then 'sold'
    when available*10<=t.stock_total then 'low'
    else 'available' end;
  return jsonb_build_object('id',t.id,'name',t.name,'description',t.description,
    'price',t.price,'config',c,'state',state,'maxPerOrder',
    case when state in ('available','low') then least(available,coalesce((c->>'purchaseLimit')::int,10),
      coalesce((e.org10_capacity->>'purchaseLimit')::int,10)) else 0 end);
end $$;

create function public.org10_public_offers(p_event_ids uuid[]) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
  select coalesce(jsonb_object_agg(e.id::text,(
    select coalesce(jsonb_agg(org10.offer(e,t) order by t.created_at,t.id),'[]'::jsonb)
    from public.ticket_types t where t.event_id=e.id)), '{}'::jsonb)
  from public.events e join public.organizers o on o.id=e.organizer_id
  where e.id=any(p_event_ids) and e.status='published' and o.is_approved and not o.is_suspended
$$;

create function org10.quote(p_event_id uuid, p_items jsonb) returns jsonb
language plpgsql stable set search_path=pg_catalog as $$
declare e public.events; t public.ticket_types; item jsonb; offer jsonb; lines jsonb:='[]';
  ids uuid[]:='{}'; tid uuid; qty int; n int:=0; base bigint:=0; buyer bigint:=0;
  commission bigint:=0; unit_b bigint; unit_c bigint; lim int;
begin
  select ev.* into e from public.events ev join public.organizers o on o.id=ev.organizer_id
    where ev.id=p_event_id and ev.status='published' and o.is_approved and not o.is_suspended
      and ev.end_at>statement_timestamp();
  if not found then raise insufficient_privilege using message='Événement indisponible'; end if;
  if p_items is null or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 100
    then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_items) order by value->>'id' loop
    if jsonb_typeof(item)<>'object' or (select count(*) from jsonb_object_keys(item))<>2
      or not (item ? 'id' and item ? 'quantity')
      or coalesce(item->>'id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      or coalesce(item->>'quantity','') !~ '^[1-9][0-9]{0,2}$' then raise invalid_parameter_value; end if;
    tid:=(item->>'id')::uuid; qty:=(item->>'quantity')::int;
    if tid=any(ids) then raise invalid_parameter_value; end if;
    ids:=array_append(ids,tid);
    select * into strict t from public.ticket_types where id=tid and event_id=e.id;
    offer:=org10.offer(e,t); lim:=(offer->>'maxPerOrder')::int;
    if qty>lim then raise check_violation using message='Quantité indisponible'; end if;
    n:=n+qty; base:=base+t.price::bigint*qty;
    unit_b:=round(t.price::numeric*0.02)::bigint; unit_c:=round(t.price::numeric*0.08)::bigint;
    buyer:=buyer+unit_b*qty; commission:=commission+unit_c*qty;
    lines:=lines||jsonb_build_array(jsonb_build_object('id',tid,'quantity',qty,'unitPrice',t.price,
      'buyerFee',unit_b*qty,'commission',unit_c*qty));
  end loop;
  if n>coalesce((e.org10_capacity->>'purchaseLimit')::int,10) or base+buyer>2147483647
    then raise check_violation using message='Limite de commande dépassée'; end if;
  return jsonb_build_object('lines',lines,'count',n,'base',base,'buyerFee',buyer,
    'commission',commission,'organizerNet',base-commission,'total',base+buyer,'loogaGross',buyer+commission);
end $$;

create function public.org10_quote(p_event_id uuid,p_items jsonb) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
  select org10.quote(p_event_id,p_items)
$$;

-- Only free orders are issued here. Paid orders are quoted without invoking a
-- payment provider. Existing verified-payment routes and receipts stay intact.
create function public.org10_free_order(p_event_id uuid,p_items jsonb,p_intent uuid,p_accepted boolean)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor0 uuid:=org04.actor(); q jsonb; fp text; previous org10.reservations;
  item jsonb; j int; intent0 uuid; issued jsonb; ticket0 uuid; result0 jsonb;
begin
  perform pg_advisory_xact_lock(406017);
  perform org04.session_id();
  if p_intent is null or p_accepted is distinct from true or
    not exists(select from public.profiles where id=actor0 and is_active) then raise insufficient_privilege; end if;
  fp:=encode(sha256(convert_to(p_items::text,'UTF8')),'hex');
  select * into previous from org10.reservations where id=p_intent;
  if found then
    if previous.actor<>actor0 or previous.event_id<>p_event_id or previous.fingerprint<>fp then raise insufficient_privilege; end if;
  else
    q:=org10.quote(p_event_id,p_items);
    if (q->>'total')::bigint<>0 then raise check_violation using message='Paiement réel non disponible dans ce parcours'; end if;
    insert into org10.reservations(id,actor,event_id,fingerprint) values(p_intent,actor0,p_event_id,fp);
    for item in select value from jsonb_array_elements(q->'lines') loop
      for j in 1..(item->>'quantity')::int loop
        intent0:=substr(encode(sha256(convert_to(p_intent::text||':'||(item->>'id')||':'||j::text,'UTF8')),'hex'),1,32)::uuid;
        issued:=public.free_once(p_event_id,(item->>'id')::uuid,1,intent0);
        ticket0:=(issued->>'out_ticket_id')::uuid;
        insert into org10.reservation_items(reservation_id,ticket_id) values(p_intent,ticket0);
      end loop;
    end loop;
  end if;
  select coalesce(jsonb_agg(ticket_id order by ticket_id),'[]'::jsonb) into result0
    from org10.reservation_items where reservation_id=p_intent;
  return jsonb_build_object('reservation_id',p_intent,'ticket_ids',result0);
end $$;

create function public.org10_save_ticketing(p_event_id uuid,p_version timestamptz,p_types jsonb,p_capacity jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare e public.events; t public.ticket_types; item jsonb; tid uuid; ids uuid[]:='{}';
  names text[]:='{}'; nm text; c jsonb; changed jsonb; version0 timestamptz; actor0 uuid:=org04.actor();
begin
  perform pg_advisory_xact_lock(406017);
  perform org04.session_id();
  select ev.* into e from public.events ev join public.organizers o on o.id=ev.organizer_id
    join public.profiles p on p.id=o.user_id where ev.id=p_event_id and o.user_id=actor0
      and p.is_active and p.role='organizer' and not o.is_suspended for update of ev;
  if not found then raise insufficient_privilege; end if;
  if p_version is distinct from e.updated_at or e.status not in ('draft','published')
    or (e.status='published' and e.end_at<=clock_timestamp()) then raise serialization_failure; end if;
  if p_types is null or jsonb_typeof(p_types)<>'array' or jsonb_array_length(p_types) not between 1 and 100
    or p_capacity is null then raise invalid_parameter_value; end if;
  perform org10.check_capacity(p_capacity,e);
  for item in select value from jsonb_array_elements(p_types) loop
    nm:=btrim(item->>'name'); c:=item->'config';
    if nm is null or length(nm) not between 1 and 100 or lower(nm)=any(names)
      or coalesce(item->>'price','') !~ '^(0|[1-9][0-9]{0,9})$'
      or (item->>'price')::numeric>2147483647
      or coalesce(item->>'stock_total','') !~ '^[1-9][0-9]{0,9}$'
      or (item->>'stock_total')::numeric>2147483647
      or length(coalesce(item->>'description',''))>2000
      or length(coalesce(item->>'advantages',''))>2000 then raise invalid_parameter_value; end if;
    names:=array_append(names,lower(nm));
    perform org10.check_config(c,e);
    tid:=nullif(item->>'id','')::uuid;
    if tid is not null then
      if tid=any(ids) then raise invalid_parameter_value; end if;
      select * into strict t from public.ticket_types where id=tid and event_id=e.id for update;
      changed:=to_jsonb(t);
      update public.ticket_types set name=nm,description=item->>'description',price=(item->>'price')::int,
        stock_total=(item->>'stock_total')::int,advantages=item->>'advantages',org10_config=c
        where id=tid returning * into t;
    else
      changed:=null;
      insert into public.ticket_types(event_id,name,description,price,stock_total,stock_remaining,advantages,org10_config)
        values(e.id,nm,item->>'description',(item->>'price')::int,(item->>'stock_total')::int,
          (item->>'stock_total')::int,item->>'advantages',c) returning * into t;
      tid:=t.id;
    end if;
    ids:=array_append(ids,tid);
    if changed is distinct from to_jsonb(t) then
      insert into org10.changes(actor,event_id,ticket_type_id,before_data,after_data)
        values(actor0,e.id,tid,changed,to_jsonb(t));
    end if;
  end loop;
  -- Preserve omitted categories and all historical references.
  for t in select * from public.ticket_types where event_id=e.id and not(id=any(ids)) loop
    changed:=to_jsonb(t);
    update public.ticket_types set org10_config=coalesce(org10_config,org10.default_config())||'{"suspended":true}'::jsonb
      where id=t.id returning * into t;
    insert into org10.changes(actor,event_id,ticket_type_id,before_data,after_data)
      values(actor0,e.id,t.id,changed,to_jsonb(t));
  end loop;
  if e.org10_capacity is distinct from p_capacity then
    insert into org10.changes(actor,event_id,before_data,after_data)
      values(actor0,e.id,e.org10_capacity,p_capacity);
  end if;
  update public.events set org10_capacity=p_capacity,updated_at=clock_timestamp()
    where id=e.id returning updated_at into version0;
  return jsonb_build_object('updated_at',version0);
end $$;

revoke all on all functions in schema org10 from public,anon,authenticated,service_role;
revoke all on function public.org10_public_offers(uuid[]),public.org10_quote(uuid,jsonb),
  public.org10_free_order(uuid,jsonb,uuid,boolean),public.org10_save_ticketing(uuid,timestamptz,jsonb,jsonb)
  from public,anon,authenticated,service_role;
grant execute on function public.org10_public_offers(uuid[]),public.org10_quote(uuid,jsonb) to anon,authenticated;
grant execute on function public.org10_free_order(uuid,jsonb,uuid,boolean),
  public.org10_save_ticketing(uuid,timestamptz,jsonb,jsonb) to authenticated;
