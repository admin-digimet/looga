create or replace function public.acc01_personal(p_actor uuid,p_session uuid,p_action text,p_values jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 person acc01.personal; old_name text; x alias for p_values; dob date;
begin
 select p.name into old_name from public.profiles p join auth.users u on u.id=p.id
 join auth.sessions s on s.user_id=p.id and s.id=p_session
 where p.id=p_actor and p.is_active and p.role in ('organizer','staff') and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now()) and (s.not_after is null or s.not_after>now())
 and (p.role<>'staff' or exists(select from public.staff_accounts sa join public.organizers so on so.id=sa.organizer_id where sa.user_id=p.id and sa.is_active and so.is_suspended=false))
 and not exists(select from public.organizers o where o.user_id=p.id and o.is_suspended);
 if not found then raise insufficient_privilege; end if;
 if p_action='limit' then
  insert into acc01.limits as l values(p_actor,now(),1,now())
  on conflict(actor) do update set
  started=case when l.started<=now()-interval '15 minutes' then now() else l.started end,
  attempts=case when l.started<=now()-interval '15 minutes' then 1 else l.attempts+1 end,last_attempt=now()
  where l.last_attempt<=now()-interval '5 seconds' and (l.attempts<5 or l.started<=now()-interval '15 minutes');
  return to_jsonb(found);
 elsif p_action='save' then
  if x - array['family','given','birth','revision','photo'] <> '{}' or jsonb_typeof(x)<>'object' then raise exception 'invalid';end if;
  insert into acc01.personal(actor) values(p_actor) on conflict do nothing;
  if not found then
   select * into person from acc01.personal where actor=p_actor for update;
   if person.revision is distinct from (x->>'revision')::uuid then raise exception 'conflict';end if;
  elsif x->>'revision' is not null then raise exception 'conflict';end if;
  if x?'family' or x?'given' or x?'birth' then
   if nullif(btrim(x->>'family'),'') is null or nullif(btrim(x->>'given'),'') is null then raise exception 'names';end if;
   dob:=(x->>'birth')::date;
   if dob>(now() at time zone 'Africa/Abidjan')::date or dob<date '0001-01-01' then raise exception 'date';end if;
   update acc01.personal set family=x->>'family',given_names=x->>'given',birth=dob where actor=p_actor;
  end if;
  update acc01.personal set revision=gen_random_uuid(),override_photo=override_photo or (x?'photo'),
   photo=case when x?'photo' then (x->>'photo')::uuid else photo end where actor=p_actor;
 elsif p_action is distinct from 'read' then raise insufficient_privilege;end if;
 select * into person from acc01.personal where actor=p_actor;
 return jsonb_build_object('family',coalesce(person.family,''),'given',coalesce(person.given_names,''),
 'name',coalesce(person.given_names||' '||person.family,old_name,''),'birth',coalesce(person.birth::text,''),
 'photo',person.photo,'override',coalesce(person.override_photo,false),'revision',person.revision);
end $$;
revoke all on function public.acc01_personal(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.acc01_personal(uuid,uuid,text,jsonb) to service_role;

create table acc01.activity(
 actor uuid not null, action text not null, happened timestamptz not null default clock_timestamp()
);
alter table acc01.activity enable row level security;
alter table acc01.activity force row level security;
revoke all on acc01.activity from public,anon,authenticated,service_role;
create index acc01_activity on acc01.activity(actor,happened desc);

create function public.acc01_security(p_actor uuid,p_session uuid,p_action text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare items jsonb; reasons text[]:='{}'; orgs uuid[];
begin
 perform public.acc01_personal(p_actor,p_session,'read','{}');
 if p_action='devices' then
  select coalesce(jsonb_agg(jsonb_build_object(
   'current',s.id=p_session,'created',s.created_at,'refreshed',s.refreshed_at,
   'device',case when user_agent ~* 'iPad|Tablet' then 'Tablette' when user_agent ~* 'Mobile|iPhone' then 'Mobile' when user_agent ~* 'Windows NT|Macintosh|X11' then 'Ordinateur' end,
   'browser',case when user_agent ~* 'Edg/' then 'Edge' when user_agent ~* 'Firefox|FxiOS' then 'Firefox' when user_agent ~* 'Chrome|CriOS' then 'Chrome' when user_agent ~* 'Safari' then 'Safari' end,
   'system',case when user_agent ~* 'Android' then 'Android' when user_agent ~* 'iPhone|iPad' then 'iOS' when user_agent ~* 'Windows' then 'Windows' when user_agent ~* 'Macintosh' then 'macOS' when user_agent ~* 'Linux' then 'Linux' end
  ) order by (s.id=p_session) desc,s.created_at desc),'[]') into items
  from auth.sessions s where s.user_id=p_actor and (s.not_after is null or s.not_after>now());
  return items;
 elsif p_action='review' then
  select array(select id from public.organizers where user_id=p_actor) into orgs;
  if cardinality(orgs)>0 then reasons:=reasons||array['owner','balance'];end if;
  if exists(select from public.events where organizer_id=any(orgs) and status::text='published'
    and (end_at is null or end_at>now())) then reasons:=array_append(reasons,'events');end if;
  if exists(select from public.tickets t join public.events e on e.id=t.event_id
    where e.organizer_id=any(orgs) or t.user_id=p_actor) then reasons:=array_append(reasons,'tickets');end if;
  if exists(select from public.payments where user_id=p_actor) then reasons:=array_append(reasons,'payments');end if;
  if exists(select from public.payout_requests where organizer_id=any(orgs)) then reasons:=array_append(reasons,'payouts');end if;
  if exists(select from public.reports where reporter_id=p_actor or target_id::text=p_actor::text)
    or exists(select from public.support_messages where user_id=p_actor) then reasons:=array_append(reasons,'support');end if;
  if exists(select from public.staff_accounts s join public.event_staff_assignments a on a.staff_id=s.id
    where s.user_id=p_actor or s.organizer_id=any(orgs)) then reasons:=array_append(reasons,'assignments');end if;
  if exists(select from org05.invitations i left join public.staff_accounts s on s.id=i.staff_id
    where issuer_id=p_actor or i.organizer_id=any(orgs) or s.user_id=p_actor) then reasons:=array_append(reasons,'invitations');end if;
  if exists(select from org07.requests where applicant=p_actor) then reasons:=array_append(reasons,'documents');end if;
  insert into acc01.activity(actor,action) values(p_actor,'requested'),(p_actor,'blocked');
  return to_jsonb(reasons);
 elsif p_action in ('email','phone','password','revoke','resend','verify','identity','refused') then
  insert into acc01.activity(actor,action) values(p_actor,p_action);
  return 'true'::jsonb;
 end if;
 raise insufficient_privilege;
end $$;
revoke all on function public.acc01_security(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.acc01_security(uuid,uuid,text) to service_role;
