-- Personal data never goes into public.profiles, whose SELECT policy is shared.
create schema acc01;
revoke all on schema acc01 from public,anon,authenticated,service_role;
create table acc01.personal(
 actor uuid primary key references auth.users(id),
 family text, given_names text, birth date,
 photo uuid, override_photo boolean not null default false,
 revision uuid not null default gen_random_uuid(),
 check ((family is null and given_names is null) or
 (family is not null and given_names is not null and length(btrim(family)) between 1 and 80
 and length(btrim(given_names)) between 1 and 100 and (family||given_names) !~ '[<>[:cntrl:]]'))
);
create table acc01.limits(
 actor uuid primary key, started timestamptz not null, attempts int not null, last_attempt timestamptz not null
);
alter table acc01.personal enable row level security;
alter table acc01.personal force row level security;
alter table acc01.limits enable row level security;
alter table acc01.limits force row level security;
revoke all on all tables in schema acc01 from public,anon,authenticated,service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('acc01-photos','acc01-photos',false,5242880,array['image/webp']);

create function public.acc01_personal(p_actor uuid,p_session uuid,p_action text,p_values jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 person acc01.personal; old_name text; x alias for p_values; dob date;
begin
 select p.name into old_name from public.profiles p join auth.users u on u.id=p.id
 join auth.sessions s on s.user_id=p.id and s.id=p_session
 where p.id=p_actor and p.is_active and p.role='organizer' and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<=now()) and (s.not_after is null or s.not_after>now())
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
