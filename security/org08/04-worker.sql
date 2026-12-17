create function org08.deliver(j org08.outbox) returns void language plpgsql set search_path='' as $$
declare e public.events; k text:=j.k||':'||extract(epoch from j.stamp); n int; msg text; incomplete boolean;
begin
 if j.kind='publish' then perform org08.publish(j.ref);return;end if;
 if j.kind='expire' then
  if exists(select from org05.invitations where id=j.ref and status='pending' and expires_at=j.stamp and expires_at<=now()) then
   perform org08.emit(k,j.kind,'team','Invitation expirée','Tu peux envoyer une nouvelle invitation.','team',j.org);
  end if;return;
 end if;
 if j.kind in ('mission','finish') then
  if exists(select from public.event_staff_assignments a join public.events ev on ev.id=a.event_id join public.staff_accounts s on s.id=a.staff_id
  where a.id=j.ref and s.user_id=j.actor and s.organizer_id=j.org and ev.organizer_id=j.org and s.is_active and ev.status<>'cancelled' and
  case when j.kind='mission' then a.valid_from=j.stamp and now()<a.valid_from else a.valid_until=j.stamp and now()>=a.valid_until end) then
   perform org08.emit(k,j.kind,'team',case when j.kind='mission' then 'Mission dans 24 heures' else 'Mission terminée' end,'Consulte ton équipe pour toute précision.','message',j.org,null,j.actor,true,true);
   if j.kind='finish' then perform org08.emit(k||'owner','expired','team','Affectation expirée','Consulte ton équipe.','team',j.org);end if;
  end if;return;
 end if;
 select * into e from public.events where id=j.ref and organizer_id=j.org;
 if not found or e.status='cancelled' then return;end if;
 if j.kind='digest' then
  select count(*) into n from org08.orders where actor=j.actor and event=j.ref and group_at=j.stamp;
  if n>0 and exists(select from public.organizers where id=j.org and user_id=j.actor) then
   perform org08.emit(k,'digest','sales',n||' commande(s) confirmée(s) en 15 min',e.title,'event',j.org);
  end if;return;
 end if;
 if j.kind='end' then
  if e.end_at=j.stamp and now()>=e.end_at and e.status in ('published','past') then
   perform org08.emit(k,'end','events','Et voilà, c’est terminé !',e.title,'statistics',j.org,e.id);
  end if;return;
 end if;
 if e.start_at is distinct from j.stamp or e.start_at<=now() then return;end if;
 incomplete:=nullif(trim(e.title),'') is null or nullif(trim(e.description),'') is null or nullif(trim(e.location_name),'') is null or e.end_at is null;
 if j.kind='draft' and e.status='draft' then
  if incomplete or not exists(select from public.ticket_types where event_id=e.id and is_active) then
   perform org08.emit(k,j.kind,'events','Il reste quelques détails','Finalise ton brouillon.','edit',j.org,e.id);
  end if;return;
 end if;
 if e.status<>'published' then return;end if;
 if j.kind='week' and e.start_at<=now()+interval '6 days' then return;end if;
 msg:=case j.kind when 'week' then 'J-7 avant votre événement !' when 'tomorrow' then 'Événement dans moins de 24 heures' when 'today' then 'C’est le grand jour !' end;
 if msg is not null then perform org08.emit(k,j.kind,'events',msg,e.title,'event',j.org,e.id);end if;
 if j.kind='tomorrow' then
  if not exists(select from public.event_staff_assignments a join public.staff_accounts s on s.id=a.staff_id join public.profiles p on p.id=s.user_id
   where a.event_id=e.id and s.organizer_id=e.organizer_id and s.is_active and p.is_active and p.role='staff' and a.valid_until>e.start_at and a.valid_from<e.end_at) then
   perform org08.emit(k||'agent','no_agent','events','Aucun agent de contrôle affecté',e.title,'team',j.org,e.id);end if;
  if not exists(select from public.ticket_types where event_id=e.id and is_active) then
   perform org08.emit(k||'setup','no_type','events','Billetterie non configurée',e.title,'tickets',j.org,e.id);end if;
  if incomplete then perform org08.emit(k||'info','missing','events','Informations essentielles incomplètes',e.title,'edit',j.org,e.id);end if;
  if not exists(select from public.tickets where event_id=e.id and status in ('valid','used')) then
   perform org08.emit(k||'zero','no_order','events','Aucune réservation confirmée',e.title,'event',j.org,e.id);end if;
 end if;
end$$;
create function org08.tick() returns int language plpgsql security definer set search_path='' as $$
declare j org08.outbox; n int:=0;
begin
 for j in select * from org08.outbox where due<=now() and attempt<8 order by due limit 100 for update skip locked loop
  begin
   perform org08.deliver(j);
   delete from org08.outbox where k=j.k;
   n:=n+1;
  exception when others then
   update org08.outbox set attempt=attempt+1,err=sqlstate,due=now()+interval '1 minute'*power(2,attempt) where k=j.k;
   insert into org08.audit(action,ref) values('retry:'||sqlstate,j.ref);
  end;
 end loop;return n;
end$$;
create function org08.expired() returns table(notice bigint) language sql stable set search_path='' as $$
 select id from org08.notifications where expires<=now() order by expires limit 100
$$;
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
