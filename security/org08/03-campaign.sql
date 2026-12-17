create function org08.publish(cid uuid) returns void language plpgsql set search_path='' as $$
declare c org08.campaigns; r record;
begin
 select * into c from org08.campaigns where id=cid and state='scheduled' and due<=now() for update;
 if not found then return;end if;
 if not exists(select from public.profiles where id=c.author and role='super_admin' and is_active) then raise insufficient_privilege;end if;
 for r in
  select g.id org,g.user_id actor,false agent from public.organizers g
  where c.audience='owners' or (c.audience='selected' and g.id=any(c.targets))
  or (c.audience in ('verified','unverified') and (c.audience='verified')=exists(select from org07.requests v where v.org=g.id and v.applicant=g.user_id and v.state='verified'))
  union all select a.organizer_id,a.user_id,true from public.staff_accounts a where c.audience='agents' and a.is_active
  order by actor,org
 loop
  perform org08.emit('campaign'||cid,c.topic,'looga',c.title,c.body,c.destination,r.org,null,r.actor,r.agent,c.important or c.topic='important',cid);
 end loop;
 update org08.campaigns set state='live',published=now(),revision=revision+1 where id=cid;
 insert into org08.audit(actor,action,ref) values(c.author,'published',cid);
end$$;
create function public.org08_campaign(op text default 'list',x jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); sid uuid:=org04.session_id(false); cid uuid:=(x->>'id')::uuid; c org08.campaigns; at0 timestamptz; r record; ids uuid[];
begin
 if auth.jwt()->>'aal' is distinct from 'aal2' or not exists(select from public.profiles p join auth.sessions s on s.user_id=p.id where s.id=sid and s.aal='aal2' and p.id=u and p.role='super_admin' and p.is_active) then raise insufficient_privilege;end if;
 if op='create' then
  insert into org08.campaigns(id,author,title,body,audience,targets,important,destination,topic)
  values(cid,u,x->>'title',x->>'body',x->>'audience',array(select jsonb_array_elements_text(x->'targets')::uuid),(x->>'important')::boolean,x->>'destination',x->>'topic');
 elsif op in ('save','send','withdraw') then
  select * into c from org08.campaigns where id=cid and author=u and revision=(x->>'revision')::int for update;
  if not found then raise serialization_failure;end if;
  if op='withdraw' and c.state in ('live','scheduled') then
   update org08.campaigns set state='withdrawn',revision=revision+1 where id=cid;
   delete from org08.outbox where kind='publish' and ref=cid;
   for r in select actor from org08.recipients join org08.notifications on notice=id where campaign=cid order by actor loop perform org08.ping(r.actor);end loop;
  elsif c.state='draft' and op='save' then
   update org08.campaigns set title=x->>'title',body=x->>'body',audience=x->>'audience',targets=array(select jsonb_array_elements_text(x->'targets')::uuid),
   important=(x->>'important')::boolean,destination=x->>'destination',topic=x->>'topic',revision=revision+1 where id=cid;
  elsif c.state='draft' and op='send' and x->>'confirm'='PUBLIER' then
   at0:=coalesce((x->>'due')::timestamptz,now());
   if at0<now() or not isfinite(at0) then raise exception 'invalid date';end if;
   update org08.campaigns set state='scheduled',due=at0,revision=revision+1 where id=cid;
   if at0=now() then perform org08.publish(cid);else perform org08.queue('publish',cid,null,at0,at0);end if;
  else raise insufficient_privilege;end if;
 elsif op is distinct from 'list' then raise insufficient_privilege;end if;
 if op<>'list' then insert into org08.audit(actor,action,ref) values(u,op,cid);end if;
 return jsonb_build_object('uid',u,'campaigns',coalesce((select jsonb_agg(to_jsonb(a) order by a.created desc) from
 (select z.*,count(rr.actor) recipients,count(rr.read_at) reads from org08.campaigns z left join org08.notifications n on n.campaign=z.id left join org08.recipients rr on rr.notice=n.id
 group by z.id order by z.created desc limit 100) a),'[]'),
 'organizations',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name) order by name) from public.organizers where not is_suspended),'[]'));
end$$;
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
revoke all on function public.org08_campaign(text,jsonb) from public,anon,service_role;
grant execute on function public.org08_campaign(text,jsonb) to authenticated;
