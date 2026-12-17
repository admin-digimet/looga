set local lock_timeout='3s';
create function org08.plan(e public.events) returns void language plpgsql set search_path='' as $$
declare s timestamptz:=e.start_at; morning timestamptz:=date_trunc('day',s,'Africa/Abidjan')+interval '8 hours';
begin
 delete from org08.outbox where ref=e.id and kind in ('week','tomorrow','today','end','draft');
 if e.status='draft' and s>now() then
  perform org08.queue('draft',e.id,e.organizer_id,greatest(now(),s-interval '24 hours'),s);
 elsif e.status='published' then
  if s-interval '7 days'>now() then perform org08.queue('week',e.id,e.organizer_id,s-interval '7 days',s);end if;
  if s-interval '24 hours'>now() then perform org08.queue('tomorrow',e.id,e.organizer_id,s-interval '24 hours',s);end if;
  if morning>now() and morning<s then perform org08.queue('today',e.id,e.organizer_id,morning,s);end if;
  if e.end_at>now() then perform org08.queue('end',e.id,e.organizer_id,e.end_at,e.end_at);end if;
 end if;
end$$;
create function org08.capture() returns trigger language plpgsql security definer set search_path='' as $$
declare e public.events; a public.staff_accounts; link public.event_staff_assignments; o uuid; msg text; k text; typ text;
begin
 if tg_table_name='tickets' then if tg_op='UPDATE' and old.status in ('valid','used') and old.purchased_at is not null then return null;end if; perform org08.sales(new.id);
 elsif tg_table_name='payments' then
  if new.status='success' then perform org08.sales(new.ticket_id);end if;
 elsif tg_table_name='events' then
  if tg_op='UPDATE' and (new.status,new.start_at,new.end_at,new.title,new.location_name,new.location_address,new.organizer_id)
    is not distinct from (old.status,old.start_at,old.end_at,old.title,old.location_name,old.location_address,old.organizer_id) then return null;end if;
  if tg_op='INSERT' or (old.status,old.start_at,old.end_at,old.organizer_id) is distinct from (new.status,new.start_at,new.end_at,new.organizer_id) then perform org08.plan(new);end if;
  if new.status='cancelled' and old.status is distinct from new.status then typ:='cancel';msg:='Événement annulé';
  elsif new.status='published' and old.status is distinct from new.status then typ:='publish';msg:='Votre événement est en ligne !';
  elsif new.status='published' then typ:='change';msg:='Modification importante de l’événement';
  end if;
  if msg is not null then perform org08.emit(typ||new.id||txid_current(),typ,'events',msg,new.title,'event',new.organizer_id,new.id);end if;
 elsif tg_table_name='requests' then
  if tg_op='UPDATE' and old.state=new.state then return null;end if;
  msg:=case new.state when 'pending' then 'Demande de vérification reçue' when 'more' then 'Complément demandé' when 'refused' then 'Demande refusée' when 'withdrawn' then 'Badge retiré · nouvelle vérification nécessaire' when 'verified' then 'Profil vérifié' end;
  if msg is not null then perform org08.emit('verify'||new.ref||':'||new.revision,'verify_'||new.state,'looga',msg,'Consulte le suivi de vérification.','settings',new.org,null,new.applicant,false,true);end if;
 elsif tg_table_name='invitations' then
  o:=new.organizer_id;k:='invite:'||new.id||':'||new.version;
  if new.status='pending' then
   perform org08.queue('expire',new.id,o,new.expires_at,new.expires_at);
   if new.delivery='failed' then perform org08.emit(k||'failed','failed','team','Échec de livraison','Vérifie l’invitation.','team',o);end if;
  else
   delete from org08.outbox where ref=new.id and kind='expire';
   if new.status='accepted' then
    perform org08.emit(k,'accepted','team','Invitation acceptée','Tu peux maintenant affecter cet agent.','team',o);
    select * into a from public.staff_accounts where id=new.staff_id and organizer_id=o;
    perform org08.emit(k||'welcome','welcome','team','Bienvenue dans l’équipe !','Tes missions apparaîtront ici.','message',o,null,a.user_id,true);
   end if;
  end if;
 elsif tg_table_name='staff_accounts' then
  if tg_op='DELETE' or (old.is_active and not new.is_active) then
   perform org08.emit('removed'||old.id||txid_current(),'removed','team','Accès agent retiré','Consulte ton équipe.','team',old.organizer_id);
  end if;
  if old.user_id is not null then perform org08.ping(old.user_id);end if;
 elsif tg_table_name='event_staff_assignments' then
  if tg_op='DELETE' then link:=old;else link:=new;end if;
  select * into a from public.staff_accounts where id=link.staff_id;
  select * into e from public.events where id=link.event_id and organizer_id=a.organizer_id;
  if not found then return null;end if;
  o:=e.organizer_id;
  delete from org08.outbox where ref=link.id and kind in ('mission','finish');
  typ:=lower(tg_op); k:='link:'||typ||':'||o||':'||txid_current();
  perform org08.emit(k,'assignment_'||typ,'team',case typ when 'insert' then 'Affectation ajoutée' when 'update' then 'Affectation modifiée' else 'Affectation retirée' end,'Consulte le planning de ton équipe.','team',o);
  perform org08.emit(k||a.id,'mission_'||typ,'team',case typ when 'insert' then 'Nouvelle mission' when 'update' then 'Mission modifiée' else 'Mission annulée' end,'Consulte tes autorisations de contrôle.','message',o,null,a.user_id,true,true);
  if tg_op<>'DELETE' then
   if link.valid_from>now()+interval '24 hours' then perform org08.queue('mission',link.id,o,link.valid_from-interval '24 hours',link.valid_from,a.user_id);end if;
   perform org08.queue('finish',link.id,o,link.valid_until,link.valid_until,a.user_id);
  end if;
 end if;
 return null;
end$$;
create constraint trigger org08_sales after insert or update of status,purchased_at on public.tickets deferrable initially deferred for each row execute function org08.capture();
create constraint trigger org08_payment after insert or update of status,confirmed_at on public.payments deferrable initially deferred for each row execute function org08.capture();
create trigger org08_event after insert or update on public.events for each row execute function org08.capture();
create trigger org08_invite after insert or update on org05.invitations for each row execute function org08.capture();
create trigger org08_verification after insert or update on org07.requests for each row execute function org08.capture();
create trigger org08_links after insert or update or delete on public.event_staff_assignments for each row execute function org08.capture();
create trigger org08_agent after update of is_active or delete on public.staff_accounts for each row execute function org08.capture();
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
