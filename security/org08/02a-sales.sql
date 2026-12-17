create function org08.queue(typ text,r uuid,o uuid,at_time timestamptz,anchor timestamptz,u uuid default null)
returns void language sql set search_path='' as $$
 insert into org08.outbox(k,kind,ref,org,due,stamp,actor)
 select typ||r::text||coalesce(u::text,'')||case when typ='digest' then extract(epoch from anchor)::text else '' end,typ,r,o,at_time,anchor,u where at_time is not null
 on conflict(k) do update set due=excluded.due,stamp=excluded.stamp,attempt=0,err=null
$$;
create function org08.sales(tid uuid) returns void language plpgsql set search_path='' as $$
declare t public.tickets; e public.events; u uuid; freq text; grp timestamptz; cap bigint; sold bigint; n int; label text; orderid text; key0 text; paid boolean;
begin
 select * into t from public.tickets where id=tid;
 if not found or t.status not in ('valid','used') or t.purchased_at is null or t.quantity<=0 or t.total_price<0 or t.total_price is null then return;end if;
 select * into strict e from public.events where id=t.event_id;
 paid:=t.total_price>0;
 if paid and not exists(select from public.payments p where p.ticket_id=t.id and p.user_id=t.user_id and p.status='success'
  and p.confirmed_at is not null and p.transaction_ref=t.reservation_id::text and p.genius_reference=t.payment_ref
  and p.amount=t.total_price::numeric+round(t.total_price::numeric*0.02)) then return;end if;
 perform pg_advisory_xact_lock(hashtextextended(e.id::text,801));
 select user_id into u from public.organizers where id=e.organizer_id;
 orderid:=coalesce(t.reservation_id,t.id)::text;
 select case when settings->>'sales'='false' then 'off' else settings->>'frequency' end into freq from org08.preferences where actor=u;
 if freq='group' then grp:=date_bin('15 min',now(),'2000-01-01'::timestamptz)+interval '15 min';end if;
 insert into org08.orders values(e.organizer_id,e.id,orderid,u,now(),grp) on conflict do nothing;
 if not found then return;end if;
 key0:='sale:'||e.id||':'||orderid;
 if grp is not null then
  perform org08.queue('digest',e.id,e.organizer_id,grp,grp,u);
 elsif coalesce(freq,'instant')='instant' then
  perform org08.emit(key0,'order','sales',case when paid then 'Nouvelle vente !' else 'Réservation gratuite confirmée' end,
   e.title,'event',e.organizer_id,e.id);
 end if;
 if paid and not exists(select from public.tickets z where z.event_id=e.id and z.id<>tid and z.status in ('valid','used') and z.total_price>0 and z.purchased_at is not null and (z.purchased_at,z.id)<(t.purchased_at,t.id)) then
  perform org08.emit('first:'||e.id,'first','sales','C’est parti !','Première vente confirmée · '||e.title,'event',e.organizer_id,e.id);
 end if;
 select sum(stock_total) into cap from public.ticket_types where event_id=e.id
 having bool_and(stock_total is not null and stock_total>=0 and stock_remaining between 0 and stock_total and stock_remaining is not null);
 if cap is null or cap<=0 then return;end if;
 select sum(z.quantity) into sold from public.tickets z where z.event_id=e.id and z.status in ('valid','used') and z.purchased_at is not null and
 (z.total_price=0 or exists(select from public.payments p where p.ticket_id=z.id and p.user_id=z.user_id and p.status='success' and p.confirmed_at is not null
 and p.transaction_ref=z.reservation_id::text and p.genius_reference=z.payment_ref and p.amount=z.total_price::numeric+round(z.total_price::numeric*.02)));
 if sold>cap or sold is null then return;end if;
 foreach n in array array[50,75,90,100] loop
  if sold*100>=cap*n and (sold-t.quantity)*100<cap*n then
   insert into org08.once_only values('threshold:'||e.id||':'||n) on conflict do nothing;
   if found then perform org08.emit('threshold:'||e.id||':'||n,'fill'||n,'sales',case when n=100 then 'Sold out !' else 'Ça se remplit !' end,e.title||' · '||n||' %','statistics',e.organizer_id,e.id);end if;
  end if;
 end loop;
 select a.name into label from public.ticket_types a where a.id=t.ticket_type_id and a.event_id=e.id and a.stock_total>0 and a.stock_remaining=0
 and a.stock_total=(select sum(z.quantity) from public.tickets z where z.ticket_type_id=a.id and z.event_id=e.id and z.status in ('valid','used') and z.purchased_at is not null and
 (z.total_price=0 or exists(select from public.payments p where p.ticket_id=z.id and p.user_id=z.user_id and p.status='success' and p.confirmed_at is not null and p.genius_reference=z.payment_ref and p.transaction_ref=z.reservation_id::text and p.amount=z.total_price::numeric+round(z.total_price::numeric*.02))));
 if found then perform org08.emit('soldout:'||t.ticket_type_id,'soldout','sales','Billets '||label||' épuisés',e.title,'tickets',e.organizer_id,e.id);end if;
end$$;
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
