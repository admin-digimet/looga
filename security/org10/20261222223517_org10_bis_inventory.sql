-- ORG10-BIS. Additive inventory, isolated holds and occurrence preparation.
-- No change to ORG04/FIN01 functions or financial records.
set local lock_timeout='3s';
set local statement_timeout='30s';

create table org10.runtime_settings (
  singleton boolean primary key default true check(singleton),
  holds_enabled boolean not null default false
);
insert into org10.runtime_settings values(true,false);
create table org10.occurrences (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null check(ends_at>starts_at),
  capacity integer not null check(capacity>0),
  state text not null check(state in ('draft','open','closed','cancelled')),
  version timestamptz not null default clock_timestamp()
);
alter table public.ticket_types add column org10_occurrence_id uuid references org10.occurrences(id);
create index org10_occurrence_event on org10.occurrences(event_id,starts_at);
create index org10_type_occurrence on public.ticket_types(org10_occurrence_id);
create table org10.holds (
  id uuid primary key,
  actor uuid not null references public.profiles(id),
  event_id uuid not null references public.events(id),
  occurrence_id uuid references org10.occurrences(id),
  fingerprint text not null,
  quote jsonb not null,
  state text not null check(state in ('active','cancelled','failed','confirmed_sim','consumed','expired')),
  created_at timestamptz not null,
  expires_at timestamptz not null check(expires_at>created_at)
);
create table org10.hold_items (
  hold_id uuid not null references org10.holds(id),
  ticket_type_id uuid not null references public.ticket_types(id),
  quantity integer not null check(quantity>0),
  days date[] not null,
  rights jsonb not null,
  primary key(hold_id,ticket_type_id)
);
create table org10.ticket_entitlements (
  ticket_id uuid primary key references public.tickets(id),
  event_id uuid not null references public.events(id),
  occurrence_id uuid references org10.occurrences(id),
  days date[] not null,
  rights jsonb not null
);
create index org10_holds_active on org10.holds(event_id,expires_at) where state='active';
create index org10_hold_items_type on org10.hold_items(ticket_type_id);
alter table org10.runtime_settings enable row level security;
alter table org10.occurrences enable row level security;
alter table org10.holds enable row level security;
alter table org10.hold_items enable row level security;
alter table org10.ticket_entitlements enable row level security;
revoke all on all tables in schema org10 from public,anon,authenticated,service_role;
revoke all on all sequences in schema org10 from public,anon,authenticated,service_role;

-- A classic ticket has no selected date. It covers every event day for
-- capacity accounting. End instants at midnight do not add an extra day.
create function org10.event_days(e public.events) returns date[]
language sql stable set search_path=pg_catalog as $$
  select coalesce(array_agg(d::date order by d),'{}'::date[])
  from generate_series(
    (e.start_at at time zone coalesce(e.timezone,'Africa/Abidjan'))::date::timestamp,
    ((e.end_at-interval '1 microsecond') at time zone coalesce(e.timezone,'Africa/Abidjan'))::date::timestamp,
    interval '1 day') d
  where e.start_at is not null and e.end_at>e.start_at and e.end_at-e.start_at<=interval '366 days'
$$;
create function org10.right_days(e public.events,t public.ticket_types) returns date[]
language plpgsql stable set search_path=pg_catalog as $$
declare c jsonb:=coalesce(t.org10_config,org10.default_config()); o org10.occurrences; result0 date[];
begin
  if c->>'access'='occurrence' then
    select * into o from org10.occurrences where id=t.org10_occurrence_id and event_id=e.id;
    if not found then return '{}'::date[]; end if;
    select coalesce(array_agg(d::date order by d),'{}'::date[]) into result0
    from generate_series((o.starts_at at time zone e.timezone)::date::timestamp,
      ((o.ends_at-interval '1 microsecond') at time zone e.timezone)::date::timestamp,interval '1 day') d;
    return result0;
  elsif c->>'access' in ('day','custom') then
    select coalesce(array_agg(x::date order by x),'{}'::date[]) into result0
      from jsonb_array_elements_text(c->'days') x;
    return result0;
  end if;
  return org10.event_days(e);
end $$;
create function org10.rights(e public.events,t public.ticket_types) returns jsonb
language sql stable set search_path=pg_catalog as $$
  select jsonb_build_object('eventId',e.id,'occurrenceId',t.org10_occurrence_id,
    'access',coalesce(t.org10_config->>'access','classic'),
    'entry',coalesce(t.org10_config->>'entry','single'),
    'days',to_jsonb(org10.right_days(e,t)),
    'conditions',coalesce(t.org10_config->>'conditions',''),
    'benefits',coalesce(t.org10_config->'benefits','[]'::jsonb))
$$;
-- Historical tickets retain their original rows. New managed tickets get
-- an immutable entitlement snapshot in a private relation.
create function org10.capture_rights() returns trigger
language plpgsql security definer set search_path=pg_catalog as $$
declare e public.events; t public.ticket_types;
begin
  select * into strict t from public.ticket_types where id=new.ticket_type_id;
  select * into strict e from public.events where id=new.event_id;
  if t.org10_config is not null or e.org10_capacity is not null then
    insert into org10.ticket_entitlements(ticket_id,event_id,occurrence_id,days,rights)
    values(new.id,e.id,t.org10_occurrence_id,org10.right_days(e,t),org10.rights(e,t));
  end if;
  return new;
end $$;
create trigger org10_capture_rights after insert on public.tickets
for each row execute function org10.capture_rights();

create function org10.ticket_days(e public.events,t public.tickets) returns date[]
language sql stable set search_path=pg_catalog as $$
  select coalesce((select x.days from org10.ticket_entitlements x where x.ticket_id=t.id),
    org10.right_days(e,tt))
  from public.ticket_types tt where tt.id=t.ticket_type_id
$$;
create function org10.usage(e public.events,p_day date default null)
returns bigint language sql stable set search_path=pg_catalog as $$
  select coalesce((select sum(t.quantity) from public.tickets t
      where t.event_id=e.id and t.status in ('pending','valid','used')
        and not exists(select from public.ticket_types tt where tt.id=t.ticket_type_id and tt.org10_occurrence_id is not null)
        and (p_day is null or p_day=any(org10.ticket_days(e,t)))),0)
    + coalesce((select sum(i.quantity) from org10.hold_items i join org10.holds h on h.id=i.hold_id
      where h.event_id=e.id and h.occurrence_id is null and h.state='active' and h.expires_at>statement_timestamp()
        and (p_day is null or p_day=any(i.days))),0)
$$;
create function org10.category_held(p_type uuid) returns bigint
language sql stable set search_path=pg_catalog as $$
  select coalesce(sum(i.quantity),0) from org10.hold_items i join org10.holds h on h.id=i.hold_id
  where i.ticket_type_id=p_type and h.state='active' and h.expires_at>statement_timestamp()
$$;
create function org10.available(e public.events,t public.ticket_types) returns bigint
language plpgsql stable set search_path=pg_catalog as $$
declare n bigint; cap bigint; d date; days0 date[]; n0 bigint;
begin
  days0:=org10.right_days(e,t);
  if cardinality(days0)=0 then return 0; end if;
  select coalesce(sum(quantity),0) into n from public.tickets where ticket_type_id=t.id and status='pending';
  n:=greatest(0,t.stock_remaining-n-org10.category_held(t.id));
  if t.org10_occurrence_id is not null then
    select capacity into cap from org10.occurrences where id=t.org10_occurrence_id and event_id=e.id;
    if cap is null then return 0; end if;
    select coalesce(sum(tk.quantity),0) into n0 from public.tickets tk
      join public.ticket_types tt on tt.id=tk.ticket_type_id
      where tt.org10_occurrence_id=t.org10_occurrence_id and tk.status in ('pending','valid','used');
    select n0+coalesce(sum(i.quantity),0) into n0 from org10.hold_items i
      join org10.holds h on h.id=i.hold_id where h.occurrence_id=t.org10_occurrence_id
        and h.state='active' and h.expires_at>statement_timestamp();
    n:=least(n,greatest(0,cap-n0));
  else
    cap:=(e.org10_capacity->>'global')::bigint;
    if cap is not null then n:=least(n,greatest(0,cap-org10.usage(e))); end if;
    foreach d in array days0 loop
      cap:=(e.org10_capacity->'daily'->>d::text)::bigint;
      if cap is not null then n:=least(n,greatest(0,cap-org10.usage(e,d))); end if;
    end loop;
  end if;
  return n;
end $$;

-- Validate new capacities against actual commitments, including active holds.
create or replace function org10.check_capacity(c jsonb,e public.events) returns void
language plpgsql set search_path=pg_catalog as $$
declare d record; allowed date[]:=org10.event_days(e);
begin
  if c is null then
    if org10.usage(e)>0 and e.org10_capacity is not null then
      raise check_violation using message='Capacités déjà engagées'; end if;
    return;
  end if;
  if jsonb_typeof(c)<>'object' or jsonb_typeof(c->'daily') is distinct from 'object'
    or coalesce(c->>'purchaseLimit','') !~ '^[1-9][0-9]{0,2}$'
    or (c->>'purchaseLimit')::int>100
    or (c->>'global' is not null and c->>'global' !~ '^[1-9][0-9]{0,8}$')
    then raise check_violation; end if;
  if c->>'global' is not null and (c->>'global')::bigint<org10.usage(e)
    then raise check_violation using message='Capacité globale déjà engagée'; end if;
  for d in select * from jsonb_each(c->'daily') loop
    if d.key !~ '^\d{4}-\d{2}-\d{2}$' or not(d.key::date=any(allowed))
      or d.value::text !~ '^[1-9][0-9]{0,8}$'
      or d.value::text::bigint<org10.usage(e,d.key::date)
      then raise check_violation using message='Capacité journalière déjà engagée ou invalide'; end if;
  end loop;
end $$;

create or replace function org10.event_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
begin
  if tg_op='UPDATE' and (new.start_at,new.end_at,new.timezone) is distinct from
      (old.start_at,old.end_at,old.timezone)
    and (old.org10_capacity is not null or exists(select from public.ticket_types
      where event_id=old.id and org10_config is not null)) then
    if org10.usage(old)>0 then raise check_violation using message='Dates déjà engagées'; end if;
    perform org10.check_config(t.org10_config,new) from public.ticket_types t
      where t.event_id=new.id and t.org10_config is not null;
    if exists(select from org10.occurrences where event_id=old.id)
      and new.timezone is distinct from old.timezone then raise check_violation; end if;
  end if;
  if new.org10_capacity is not null then perform org10.check_capacity(new.org10_capacity,new); end if;
  return new;
end $$;

create function org10.inventory_type_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare e public.events; committed bigint; held bigint;
begin
  if tg_op='DELETE' then
    if org10.category_held(old.id)>0 then raise check_violation using message='Réservation active'; end if;
    return old;
  end if;
  if new.org10_occurrence_id is not null and
    (coalesce(new.org10_config->>'access','')<>'occurrence' or not exists(
      select from org10.occurrences where id=new.org10_occurrence_id and event_id=new.event_id))
    then raise check_violation using message='Occurrence incompatible'; end if;
  if tg_op='UPDATE' then
    held:=org10.category_held(old.id);
    if new.org10_occurrence_id is distinct from old.org10_occurrence_id then
      if held>0 or exists(select from public.tickets where ticket_type_id=old.id)
        then raise check_violation using message='Occurrence déjà attribuée'; end if;
    end if;
    if held>0 and (new.price,new.org10_config->'access',new.org10_config->'days',new.org10_config->'entry',
        new.org10_config->'conditions',new.org10_config->'benefits',new.org10_occurrence_id)
      is distinct from (old.price,old.org10_config->'access',old.org10_config->'days',old.org10_config->'entry',
        old.org10_config->'conditions',old.org10_config->'benefits',old.org10_occurrence_id)
      then raise check_violation using message='Droits ou prix réservés'; end if;
    select coalesce(sum(quantity),0) into committed from public.tickets
      where ticket_type_id=old.id and status in ('pending','valid','used');
    if new.stock_total<committed+held then raise check_violation using message='Stock déjà engagé'; end if;
  end if;
  return new;
end $$;
create trigger org10_inventory_type_guard before insert or update or delete on public.ticket_types
for each row execute function org10.inventory_type_guard();
-- Check the caller before the security-definer inventory trigger runs.
create function org10.occurrence_link_guard() returns trigger language plpgsql
set search_path=pg_catalog as $$
begin
  if (tg_op='INSERT' and new.org10_occurrence_id is not null) or
    (tg_op='UPDATE' and new.org10_occurrence_id is distinct from old.org10_occurrence_id)
    then if current_user<>'postgres' then raise insufficient_privilege; end if; end if;
  return new;
end $$;
create trigger org10_occurrence_link_guard before insert or update on public.ticket_types
for each row execute function org10.occurrence_link_guard();

-- ORG04's statement gate serializes this guard with all reservations and
-- legacy ticket writes. Free issuance already decrements stock_remaining.
create or replace function org10.ticket_guard() returns trigger language plpgsql security definer
set search_path=pg_catalog as $$
declare t public.ticket_types; e public.events; c jsonb; d date; cap bigint; n bigint;
  now0 timestamptz:=clock_timestamp(); days0 date[];
begin
  select * into strict t from public.ticket_types where id=new.ticket_type_id and event_id=new.event_id;
  select * into strict e from public.events where id=new.event_id;
  c:=t.org10_config;
  if c is not null then
    if new.quantity<>1 or new.total_price<>t.price or not t.is_active or e.status<>'published'
      or e.end_at is null or now0>=e.end_at or (c->>'suspended')::boolean
      or c->>'access'<>'classic' or c->>'entry'<>'single'
      or (c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz)
      or (c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz)
      then raise check_violation using message='Billet indisponible'; end if;
  end if;
  if new.status in ('pending','valid','used') then
    select coalesce(sum(quantity),0) into n from public.tickets where ticket_type_id=t.id
      and status in ('pending','valid','used');
    if n+org10.category_held(t.id)+new.quantity>t.stock_total
      then raise check_violation using message='Stock épuisé'; end if;
    if e.org10_capacity is not null and t.org10_occurrence_id is null then
      cap:=(e.org10_capacity->>'global')::bigint;
      if cap is not null and org10.usage(e)+new.quantity>cap
        then raise check_violation using message='Capacité globale épuisée'; end if;
      days0:=org10.right_days(e,t);
      foreach d in array days0 loop
        cap:=(e.org10_capacity->'daily'->>d::text)::bigint;
        if cap is not null and org10.usage(e,d)+new.quantity>cap
          then raise check_violation using message='Capacité journalière épuisée'; end if;
      end loop;
    end if;
  end if;
  return new;
end $$;

create or replace function org10.offer(e public.events,t public.ticket_types) returns jsonb
language plpgsql stable set search_path=pg_catalog as $$
declare c jsonb:=coalesce(t.org10_config,org10.default_config()); n bigint; state text;
  now0 timestamptz:=statement_timestamp();
begin
  if t.org10_config is null then
    c:=jsonb_set(c,'{style}',to_jsonb(case when lower(btrim(t.name))='vip' then 'vip'::text
      when lower(btrim(t.name))='early bird' then 'early'::text when t.price=0 then 'free'::text
      when lower(btrim(t.name))='standard' then 'standard'::text else 'custom'::text end));
  end if;
  n:=org10.available(e,t);
  state:=case
    when t.price<0 or t.price::bigint+round(t.price::numeric*0.02)>2147483647 or t.stock_total<0 then 'suspended'
    when e.status<>'published' or not t.is_active or (c->>'suspended')::boolean
      or c->>'access'<>'classic' or c->>'entry'<>'single' then 'suspended'
    when e.end_at is null or now0>=e.end_at then 'closed'
    when c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz then 'closed'
    when c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz then 'soon'
    when n=0 then 'sold' when n*10<=t.stock_total then 'low' else 'available' end;
  return jsonb_build_object('id',t.id,'name',t.name,'description',t.description,'price',t.price,
    'advantages',t.advantages,'managed',t.org10_config is not null,
    'orderLimit',coalesce((e.org10_capacity->>'purchaseLimit')::int,10),'config',c,'state',state,
    'days',to_jsonb(org10.right_days(e,t)),'occurrenceId',t.org10_occurrence_id,
    'maxPerOrder',case when state in ('available','low') then least(n,
      coalesce((c->>'purchaseLimit')::int,10),coalesce((e.org10_capacity->>'purchaseLimit')::int,10)) else 0 end);
end $$;

-- Only a protected owner RPC may create or change occurrence associations.
create function public.org10_save_occurrence(p_event uuid,p_id uuid,p_version timestamptz,
  p_start timestamptz,p_end timestamptz,p_capacity integer,p_state text,p_types uuid[])
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare e public.events; o org10.occurrences; tid uuid; n bigint; d date; current0 bigint;
begin
  perform pg_advisory_xact_lock(406017);
  perform org04.session_id();
  select ev.* into e from public.events ev join public.organizers org on org.id=ev.organizer_id
    join public.profiles p on p.id=org.user_id where ev.id=p_event and org.user_id=org04.actor()
      and p.is_active and p.role='organizer' and not org.is_suspended;
  if not found then raise insufficient_privilege; end if;
  if p_start is null or p_end is null or p_end<=p_start or p_end-p_start>interval '366 days'
    or p_capacity is null or p_capacity<1 or p_state is null or p_state not in ('draft','open','closed','cancelled')
    or (p_state='open' and p_start<=clock_timestamp()) or p_types is null
    or cardinality(p_types)>100 or cardinality(p_types)<>(select count(distinct x) from unnest(p_types) x)
    then raise invalid_parameter_value; end if;
  if p_id is not null then
    select * into o from org10.occurrences where id=p_id and event_id=e.id for update;
    if not found or p_version is distinct from o.version then raise serialization_failure; end if;
    select coalesce(sum(t.quantity),0) into n from public.tickets t join public.ticket_types tt on tt.id=t.ticket_type_id
      where tt.org10_occurrence_id=o.id and t.status in ('pending','valid','used');
    select n+coalesce(sum(i.quantity),0) into n from org10.hold_items i join org10.holds h on h.id=i.hold_id
      where h.occurrence_id=o.id and h.state='active' and h.expires_at>clock_timestamp();
    if p_capacity<n or (n>0 and ((p_start,p_end) is distinct from (o.starts_at,o.ends_at)
        or exists(select from public.ticket_types where org10_occurrence_id=o.id and not(id=any(p_types)))))
      then raise check_violation using message='Occurrence déjà engagée'; end if;
    update org10.occurrences set starts_at=p_start,ends_at=p_end,capacity=p_capacity,state=p_state,
      version=clock_timestamp() where id=o.id returning * into o;
  else
    insert into org10.occurrences(event_id,starts_at,ends_at,capacity,state)
      values(e.id,p_start,p_end,p_capacity,p_state) returning * into o;
  end if;
  foreach tid in array p_types loop
    if not exists(select from public.ticket_types where id=tid and event_id=e.id
      and org10_config->>'access'='occurrence' and (org10_occurrence_id is null or org10_occurrence_id=o.id))
      then raise check_violation using message='Catégorie incompatible'; end if;
    update public.ticket_types set org10_occurrence_id=o.id where id=tid;
  end loop;
  update public.ticket_types set org10_occurrence_id=null
    where org10_occurrence_id=o.id and not(id=any(p_types));
  insert into org10.changes(actor,event_id,before_data,after_data)
    values(org04.actor(),e.id,null,to_jsonb(o));
  return to_jsonb(o);
end $$;

create function public.org10_admin_occurrences(p_event uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare result0 jsonb;
begin
  perform org04.session_id();
  if not exists(select from public.events e join public.organizers o on o.id=e.organizer_id
    join public.profiles p on p.id=o.user_id where e.id=p_event and o.user_id=org04.actor()
      and p.is_active and p.role='organizer' and not o.is_suspended) then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(to_jsonb(x)||jsonb_build_object('typeIds',(
    select coalesce(jsonb_agg(t.id order by t.id),'[]'::jsonb) from public.ticket_types t
      where t.org10_occurrence_id=x.id)) order by x.starts_at),'[]'::jsonb)
    into result0 from org10.occurrences x where x.event_id=p_event;
  return result0;
end $$;
create function public.org10_public_occurrences(p_event uuid) returns jsonb
language sql stable security definer set search_path=pg_catalog as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'startsAt',x.starts_at,'endsAt',x.ends_at,
    'salesOpen',false) order by x.starts_at),'[]'::jsonb)
  from org10.occurrences x join public.events e on e.id=x.event_id
    join public.organizers o on o.id=e.organizer_id
  where x.event_id=p_event and x.state='open' and x.starts_at>statement_timestamp()
    and e.status='published' and o.is_approved and not o.is_suspended
$$;

-- The same validation is used for quotes and reservations. Prepared rights
-- can only be exercised by the database owner in rollback-only tests.
create function org10.quote_core(p_event uuid,p_items jsonb,p_occurrence uuid,p_prepare boolean)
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
  if p_occurrence is null then
    cap:=(e.org10_capacity->>'global')::bigint;
    if cap is not null and org10.usage(e)+n>cap then raise check_violation using message='Capacité globale épuisée'; end if;
    for d in select key::date from jsonb_each(requested) loop
      cap:=(e.org10_capacity->'daily'->>d::text)::bigint;
      if cap is not null and org10.usage(e,d)+(requested->>d::text)::bigint>cap
        then raise check_violation using message='Capacité journalière épuisée'; end if;
    end loop;
  end if;
  return jsonb_build_object('lines',lines,'count',n,'base',base,'buyerFee',buyer,'commission',commission,
    'organizerNet',base-commission,'total',base+buyer,'loogaGross',buyer+commission);
end $$;
create or replace function org10.quote(p_event_id uuid,p_items jsonb) returns jsonb
language sql stable set search_path=pg_catalog as $$
  select org10.quote_core(p_event_id,p_items,null,false)
$$;

create function org10.expire_holds() returns void language sql volatile set search_path=pg_catalog as $$
  update org10.holds set state='expired' where state='active' and expires_at<=clock_timestamp()
$$;
create function org10.hold_result(h org10.holds) returns jsonb
language sql volatile set search_path=pg_catalog as $$
  select jsonb_build_object('reservation_id',h.id,'expiresAt',h.expires_at,'serverNow',clock_timestamp(),
    'state',case when h.state='active' and h.expires_at<=clock_timestamp() then 'expired' else h.state end,
    'quote',h.quote)
$$;
create function org10.hold_core(p_actor uuid,p_event uuid,p_items jsonb,p_occurrence uuid,
  p_intent uuid,p_prepare boolean) returns jsonb language plpgsql volatile set search_path=pg_catalog as $$
declare h org10.holds; q jsonb; fp text; line jsonb; now0 timestamptz; normalized jsonb;
begin
  perform pg_advisory_xact_lock(406017);
  perform org10.expire_holds();
  if p_actor is null or p_intent is null or not exists(select from public.profiles where id=p_actor and is_active)
    or p_items is null or jsonb_typeof(p_items)<>'array' then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(x order by x->>'id'),'[]'::jsonb) into normalized from jsonb_array_elements(p_items) x;
  fp:=encode(sha256(convert_to(jsonb_build_array(p_event,p_occurrence,normalized)::text,'UTF8')),'hex');
  select * into h from org10.holds where id=p_intent;
  if found then
    if h.actor<>p_actor or h.fingerprint<>fp then raise insufficient_privilege; end if;
    return org10.hold_result(h);
  end if;
  if exists(select from org10.holds where actor=p_actor and event_id=p_event and state='active')
    then raise check_violation using message='Réservation déjà active'; end if;
  q:=org10.quote_core(p_event,normalized,p_occurrence,p_prepare);
  now0:=clock_timestamp();
  insert into org10.holds(id,actor,event_id,occurrence_id,fingerprint,quote,state,created_at,expires_at)
    values(p_intent,p_actor,p_event,p_occurrence,fp,q,'active',now0,now0+interval '10 minutes') returning * into h;
  for line in select value from jsonb_array_elements(q->'lines') loop
    insert into org10.hold_items(hold_id,ticket_type_id,quantity,days,rights)
      values(h.id,(line->>'id')::uuid,(line->>'quantity')::int,
        array(select x::date from jsonb_array_elements_text(line->'days') x),line->'rights');
  end loop;
  return org10.hold_result(h);
end $$;
create function public.org10_start_hold(p_event uuid,p_items jsonb,p_intent uuid,p_accepted boolean,
  p_occurrence uuid default null) returns jsonb language plpgsql security definer
set search_path=pg_catalog as $$
begin
  perform org04.session_id();
  if p_accepted is distinct from true or not (select holds_enabled from org10.runtime_settings where singleton)
    then raise insufficient_privilege; end if;
  return org10.hold_core(org04.actor(),p_event,p_items,p_occurrence,p_intent,false);
end $$;
-- Browser outcomes only affect this isolated simulation ledger. They cannot
-- issue paid tickets, create payments, credits or financial entries.
create function public.org10_finish_hold(p_intent uuid,p_outcome text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare h org10.holds;
begin
  perform pg_advisory_xact_lock(406017); perform org04.session_id(); perform org10.expire_holds();
  if p_outcome is null or p_outcome not in ('active','cancelled','failed','confirmed_sim')
    then raise invalid_parameter_value; end if;
  select * into h from org10.holds where id=p_intent and actor=org04.actor() for update;
  if not found then raise insufficient_privilege; end if;
  if h.state='active' and p_outcome<>'active' then
    update org10.holds set state=p_outcome where id=h.id returning * into h;
  end if;
  return org10.hold_result(h);
end $$;
create function public.org10_confirm_free_hold(p_intent uuid) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare h org10.holds; items jsonb;
begin
  perform pg_advisory_xact_lock(406017); perform org04.session_id(); perform org10.expire_holds();
  select * into h from org10.holds where id=p_intent and actor=org04.actor() for update;
  if not found then raise insufficient_privilege; end if;
  if (h.quote->>'total')::bigint<>0 or h.state not in ('active','consumed') then raise check_violation; end if;
  select jsonb_agg(jsonb_build_object('id',ticket_type_id,'quantity',quantity) order by ticket_type_id)
    into items from org10.hold_items where hold_id=h.id;
  if h.state='active' then update org10.holds set state='consumed' where id=h.id; end if;
  -- Failure rolls back the state change and every issued ticket together.
  return public.org10_free_order(h.event_id,items,h.id,true);
end $$;
create function public.org10_my_entitlement(p_ticket uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare result0 jsonb;
begin
  perform org04.session_id();
  select x.rights into result0 from org10.ticket_entitlements x join public.tickets t on t.id=x.ticket_id
    where t.id=p_ticket and t.user_id=org04.actor();
  return result0;
end $$;

create or replace function public.org10_admin_stats(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path=pg_catalog as $$
declare e public.events; result0 jsonb;
begin
  perform org04.session_id();
  select ev.* into e from public.events ev join public.organizers o on o.id=ev.organizer_id
    join public.profiles p on p.id=o.user_id where ev.id=p_event_id and o.user_id=org04.actor()
      and p.is_active and p.role='organizer' and not o.is_suspended;
  if not found then raise insufficient_privilege; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'initial',t.stock_total,'issued',s.issued,
    'held',s.pending+org10.category_held(t.id),'available',org10.available(e,t),
    'days',to_jsonb(org10.right_days(e,t)),'offer',org10.offer(e,t)) order by t.created_at,t.id),'[]'::jsonb)
    into result0 from public.ticket_types t cross join lateral (
      select coalesce(sum(quantity) filter(where status in ('valid','used')),0) issued,
        coalesce(sum(quantity) filter(where status='pending'),0) pending from public.tickets where ticket_type_id=t.id
    ) s where t.event_id=e.id;
  return result0;
end $$;
revoke all on all functions in schema org10 from public,anon,authenticated,service_role;
revoke all on function public.org10_save_occurrence(uuid,uuid,timestamptz,timestamptz,timestamptz,integer,text,uuid[]),
  public.org10_admin_occurrences(uuid),public.org10_public_occurrences(uuid),
  public.org10_start_hold(uuid,jsonb,uuid,boolean,uuid),public.org10_finish_hold(uuid,text),
  public.org10_confirm_free_hold(uuid),public.org10_my_entitlement(uuid) from public,anon,authenticated,service_role;
grant execute on function public.org10_save_occurrence(uuid,uuid,timestamptz,timestamptz,timestamptz,integer,text,uuid[]),
  public.org10_admin_occurrences(uuid),public.org10_start_hold(uuid,jsonb,uuid,boolean,uuid),
  public.org10_finish_hold(uuid,text),public.org10_confirm_free_hold(uuid),public.org10_my_entitlement(uuid) to authenticated;
grant execute on function public.org10_public_occurrences(uuid) to anon,authenticated;
