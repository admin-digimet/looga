-- Preserve the presentation of historical categories in public offers.
create or replace function org10.offer(e public.events, t public.ticket_types) returns jsonb
language plpgsql stable set search_path=pg_catalog as $$
declare c jsonb:=coalesce(t.org10_config,org10.default_config()); held bigint; used bigint;
  available bigint; cap bigint; state text; now0 timestamptz:=statement_timestamp();
begin
  if t.org10_config is null then
    c:=jsonb_set(c,'{style}',to_jsonb(case when lower(btrim(t.name))='vip' then 'vip'::text
      when lower(btrim(t.name))='early bird' then 'early'::text when t.price=0 then 'free'::text
      when lower(btrim(t.name))='standard' then 'standard'::text else 'custom'::text end));
  end if;
  select coalesce(sum(quantity),0) into held from public.tickets where ticket_type_id=t.id and status='pending';
  select coalesce(sum(quantity),0) into used from public.tickets
    where event_id=e.id and status in ('pending','valid','used');
  available:=greatest(0,t.stock_remaining-held);
  cap:=(e.org10_capacity->>'global')::bigint;
  if cap is not null then available:=least(available,greatest(0,cap-used)); end if;
  select min(value::bigint) into cap from jsonb_each_text(coalesce(e.org10_capacity->'daily','{}'::jsonb));
  if cap is not null then available:=least(available,greatest(0,cap-used)); end if;
  state:=case
    when t.price<0 or t.price::bigint+round(t.price::numeric*0.02)>2147483647 or t.stock_total<0 then 'suspended'
    when e.status<>'published' or not t.is_active or (c->>'suspended')::boolean
      or c->>'access'<>'classic' or c->>'entry'<>'single' then 'suspended'
    when e.end_at is null or now0>=e.end_at then 'closed'
    when c->>'saleEnd' is not null and now0>=(c->>'saleEnd')::timestamptz then 'closed'
    when c->>'saleStart' is not null and now0<(c->>'saleStart')::timestamptz then 'soon'
    when available=0 then 'sold'
    when available*10<=t.stock_total then 'low'
    else 'available' end;
  return jsonb_build_object('id',t.id,'name',t.name,'description',t.description,
    'price',t.price,'advantages',t.advantages,'managed',t.org10_config is not null,'orderLimit',coalesce((e.org10_capacity->>'purchaseLimit')::int,10),'config',c,'state',state,'maxPerOrder',
    case when state in ('available','low') then least(available,coalesce((c->>'purchaseLimit')::int,10),
      coalesce((e.org10_capacity->>'purchaseLimit')::int,10)) else 0 end);
end $$;

revoke all on function org10.offer(public.events,public.ticket_types) from public,anon,authenticated,service_role;


alter table public.ticket_types add constraint org10_price_range
  check (org10_config is null or price between 0 and 2105376124);
