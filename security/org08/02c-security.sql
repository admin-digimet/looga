set local lock_timeout='3s';
create function org08.sensitive() returns trigger language plpgsql security definer set search_path='' as $$
declare is_agent boolean; o uuid; k text;
begin
 if tg_table_name='exceptions' then
  select e.organizer_id into o from public.tickets t join public.events e on e.id=t.event_id where t.id=new.ticket;
  perform org08.emit('anomaly'||new.ticket,'anomaly','finance','Anomalie financière détectée','Un paiement nécessite une vérification.','wallet',o,null,null,false,true);
 else
  select role='staff' into is_agent from public.profiles where id=new.id;
  k:='security'||new.id||':'||txid_current();
  if old.encrypted_password is distinct from new.encrypted_password and nullif(new.encrypted_password,'') is not null then
   perform org08.emit(k||'pass','password','security','Mot de passe modifié','Vérifie tes sessions.','account',null,null,new.id,is_agent,true);
  end if;
  if new.email is distinct from old.email and new.email_confirmed_at is not null then
   perform org08.emit(k||'email','email','security','Adresse e-mail modifiée','Vérifie tes coordonnées.','account',null,null,new.id,is_agent,true);
  end if;
  if new.phone is distinct from old.phone and new.phone_confirmed_at is not null then
   perform org08.emit(k||'phone','phone','security','Numéro confirmé et modifié','Vérifie tes coordonnées.','account',null,null,new.id,is_agent,true);
  end if;
 end if;
 return null;
exception when others then
 -- Never block an Auth change or a payment safeguard. Record SQLSTATE only.
 insert into org08.audit(action) values('capture:'||sqlstate);return null;
end$$;
create trigger org08_anomaly after insert on org04.exceptions for each row execute function org08.sensitive();
create trigger org08_identity after update of encrypted_password,email,phone on auth.users for each row execute function org08.sensitive();
create function public.org08_revoked(p_actor uuid,p_session uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.acc01_personal(p_actor,p_session,'read','{}');
 perform org08.emit('revoke'||p_session||date_trunc('minute',now()),'revoke','security','Autres sessions révoquées','Les jetons déjà émis peuvent rester valides jusqu’à expiration.','account',null,null,p_actor,(select role='staff' from public.profiles where id=p_actor),true);
end$$;
revoke all on function public.org08_revoked(uuid,uuid) from public,anon,authenticated;
grant execute on function public.org08_revoked(uuid,uuid) to service_role;
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
