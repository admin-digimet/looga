-- Isolated simulations never create tickets, payments, or actual stock holds.
create table org10.simulations (
  id uuid primary key,
  actor uuid not null references public.profiles(id),
  event_id uuid not null references public.events(id),
  fingerprint text not null,
  items jsonb not null,
  quote jsonb not null,
  state text not null check(state in ('pending','confirmed','failed')),
  created_at timestamptz not null,
  expires_at timestamptz not null
);
alter table org10.simulations enable row level security;
revoke all on org10.simulations from public,anon,authenticated,service_role;
create index org10_simulations_active on org10.simulations(event_id,expires_at) where state='pending';

create function org10.simulation_result(s org10.simulations) returns jsonb
language sql volatile set search_path=pg_catalog as $$
  select jsonb_build_object('reservation_id',s.id,'expiresAt',s.expires_at,'serverNow',clock_timestamp(),
    'state',case when s.state='pending' and s.expires_at<=clock_timestamp() then 'expired' else s.state end,
    'quote',s.quote)
$$;

create function public.org10_start_simulation(p_event_id uuid,p_items jsonb,p_intent uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare actor0 uuid:=org04.actor(); s org10.simulations; q jsonb; fp text; line jsonb;
  t public.ticket_types; e public.events; held bigint; simulated bigint; used bigint; cap bigint;
  now0 timestamptz;
begin
  perform pg_advisory_xact_lock(406017);
  perform org04.session_id();
  if p_intent is null or not exists(select from public.profiles where id=actor0 and is_active)
    or p_items is null or jsonb_typeof(p_items)<>'array' then raise insufficient_privilege; end if;
  select encode(sha256(convert_to(coalesce(jsonb_agg(x order by x->>'id'),'[]'::jsonb)::text,'UTF8')),'hex')
    into fp from jsonb_array_elements(p_items) x;
  select * into s from org10.simulations where id=p_intent;
  if found then
    if s.actor<>actor0 or s.event_id<>p_event_id or s.fingerprint<>fp then raise insufficient_privilege; end if;
    return org10.simulation_result(s);
  end if;
  now0:=clock_timestamp();
  if exists(select from org10.simulations where actor=actor0 and event_id=p_event_id and state='pending' and expires_at>now0)
    then raise check_violation using message='Simulation déjà active'; end if;
  q:=org10.quote(p_event_id,p_items);
  if (q->>'total')::bigint=0 then raise check_violation using message='Simulation réservée aux paniers payants'; end if;
  select * into strict e from public.events where id=p_event_id;
  for line in select value from jsonb_array_elements(q->'lines') loop
    select * into strict t from public.ticket_types where id=(line->>'id')::uuid and event_id=e.id;
    select coalesce(sum(quantity),0) into held from public.tickets where ticket_type_id=t.id and status='pending';
    select coalesce(sum((x->>'quantity')::bigint),0) into simulated
      from org10.simulations z cross join lateral jsonb_array_elements(z.items) x
      where z.event_id=e.id and z.state='pending' and z.expires_at>now0 and x->>'id'=t.id::text;
    if (line->>'quantity')::bigint+held+simulated>t.stock_remaining
      then raise check_violation using message='Stock simulé insuffisant'; end if;
  end loop;
  select coalesce(sum(quantity),0) into used from public.tickets
    where event_id=e.id and status in ('pending','valid','used');
  select coalesce(sum((x->>'quantity')::bigint),0) into simulated
    from org10.simulations z cross join lateral jsonb_array_elements(z.items) x
    where z.event_id=e.id and z.state='pending' and z.expires_at>now0;
  cap:=(e.org10_capacity->>'global')::bigint;
  if cap is not null and used+simulated+(q->>'count')::bigint>cap then raise check_violation; end if;
  if exists(select from jsonb_each_text(coalesce(e.org10_capacity->'daily','{}'::jsonb)) d
    where d.value::bigint<used+simulated+(q->>'count')::bigint) then raise check_violation; end if;
  insert into org10.simulations(id,actor,event_id,fingerprint,items,quote,state,created_at,expires_at)
    values(p_intent,actor0,e.id,fp,p_items,q,'pending',now0,now0+interval '10 minutes') returning * into s;
  return org10.simulation_result(s);
end $$;

create function public.org10_finish_simulation(p_intent uuid,p_outcome text) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare s org10.simulations;
begin
  perform pg_advisory_xact_lock(406017);
  perform org04.session_id();
  if p_outcome is null or p_outcome not in ('pending','confirmed','failed') then raise invalid_parameter_value; end if;
  select * into s from org10.simulations where id=p_intent and actor=org04.actor() for update;
  if not found then raise insufficient_privilege; end if;
  if s.state='pending' and s.expires_at>clock_timestamp() and p_outcome<>'pending' then
    update org10.simulations set state=p_outcome where id=s.id returning * into s;
  end if;
  return org10.simulation_result(s);
end $$;
revoke all on function org10.simulation_result(org10.simulations) from public,anon,authenticated,service_role;
revoke all on function public.org10_start_simulation(uuid,jsonb,uuid),public.org10_finish_simulation(uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function public.org10_start_simulation(uuid,jsonb,uuid),public.org10_finish_simulation(uuid,text) to authenticated;
