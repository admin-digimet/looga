-- Apply as one migration. No backfill or changes to commercial approval.
create schema org07;
revoke all on schema org07 from public, anon, authenticated;
grant usage on schema org07 to service_role;
create table org07.profile(
 org uuid primary key references public.organizers(id),
 kind text check(kind in ('solo','company','association','group','public','other')),
 sectors text[] not null default '{}' check(sectors <@ array['soirees','concerts','festival','autre']),
 city text check(city in ('Abidjan','Grand-Bassam','Assinie')),
 links jsonb not null default '{}', cover text, legal_revision integer not null default 0,
 published_description boolean not null default false
);
create table org07.requests(
 ref uuid primary key default gen_random_uuid(), org uuid not null references public.organizers(id),
 applicant uuid not null, kind text not null, state text not null default 'pending'
 check(state in ('pending','more','verified','refused','withdrawn')),
 files text[] not null, reason text, submitted timestamptz not null default now(),
 changed timestamptz not null default now(), validated timestamptz, revision integer not null default 1
);
create unique index org07_active on org07.requests(org) where state in ('pending','more','verified');
create index org07_history on org07.requests(org,submitted desc);
create table org07.audit(
 ref uuid not null references org07.requests(ref), actor uuid, action text not null,
 happened timestamptz not null default clock_timestamp(), reason text, note text
);
create index org07_log on org07.audit(ref,happened);
alter table org07.profile enable row level security;
alter table org07.profile force row level security;
alter table org07.requests enable row level security;
alter table org07.requests force row level security;
alter table org07.audit enable row level security;
alter table org07.audit force row level security;
revoke all on all tables in schema org07 from public,anon,authenticated,service_role;
grant select,insert,update on org07.profile,org07.requests to service_role;
grant select,insert on org07.audit to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('org07-brand','org07-brand',true,5242880,array['image/webp']),
 ('org07-proof','org07-proof',false,5242880,array['image/png','image/jpeg','application/pdf']);

create function org07.renew() returns trigger language plpgsql security definer set search_path='' as $$
declare target uuid; who uuid;
begin
 if tg_table_schema='public' then
   target:=new.id; who:=old.user_id;
 else
   target:=new.org; select user_id into who from public.organizers where id=target;
 end if;
 with suspended as (
   update org07.requests set state='withdrawn', changed=clock_timestamp(),revision=revision+1,
   reason='Identité modifiée. Nouvelle vérification nécessaire.'
   where org=target and state in ('pending','more','verified') returning ref,reason
 ) insert into org07.audit(ref,actor,action,reason) select ref,who,'renew',reason from suspended;
 return new;
end $$;
revoke all on function org07.renew() from public,anon,authenticated;
create trigger org07_identity after update on public.organizers for each row
 when (old.name is distinct from new.name or old.user_id is distinct from new.user_id)
 execute function org07.renew();
create trigger org07_kind after update on org07.profile for each row
 when (old.kind is distinct from new.kind or old.legal_revision<>new.legal_revision)
 execute function org07.renew();

create function public.org07_public(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',o.id,'name',o.name,'logo',o.logo_url,'cover',p.cover,
 'description',case when p.published_description then o.description end,'city',p.city,
 'sectors',p.sectors,'links',p.links,'verified',exists(select from org07.requests r
 where r.org=o.id and r.applicant=o.user_id and r.state='verified' and r.kind=p.kind))
 from public.organizers o join public.profiles u on u.id=o.user_id left join org07.profile p on p.org=o.id
 where o.id=p_id and o.is_approved and not o.is_suspended and u.is_active and u.role='organizer'
$$;
revoke all on function public.org07_public(uuid) from public;
grant execute on function public.org07_public(uuid) to anon,authenticated,service_role;

create function public.org07_manage(p_actor uuid,p_action text,p_input jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare
 o public.organizers; p org07.profile; r org07.requests; x alias for p_input;
 reviewer boolean; target uuid; docs text[]; result jsonb; op text:=p_action;
 why text:=nullif(btrim(x->>'reason'),''); next_state text:=x->>'state';
begin
 select role='super_admin' into reviewer from public.profiles
 where id=p_actor and is_active and role in ('organizer','super_admin') for share;
 if reviewer is null then raise insufficient_privilege; end if;
 if reviewer and op='queue' then
  with all_rows as (
   select a.ref,a.org,a.kind,a.state,a.submitted,a.changed,b.name,b.logo_url logo
   from org07.requests a join public.organizers b on b.id=a.org
  ), matching as (
   select * from all_rows where (coalesce(x->>'state','')='' or state=x->>'state')
    and (coalesce(x->>'kind','')='' or kind=x->>'kind')
    and strpos(lower(name||' '||ref::text),lower(coalesce(x->>'q','')))>0
  ) select jsonb_build_object('counts',(select jsonb_object_agg(state,n) from (select state,count(*) n from all_rows group by state) c),
   'total',(select count(*) from matching),'rows',(select coalesce(jsonb_agg(t),'[]') from (
   select * from matching order by case when x->>'sort'='asc' then submitted end, submitted desc,ref
   limit 15 offset greatest(0,(x->>'page')::integer)*15) t)) into result;
  return result;
 end if;
 if reviewer then
  select org into target from org07.requests where ref=(x->>'ref')::uuid;
 else target:=(x->>'id')::uuid; end if;
 select * into o from public.organizers where id=target and (reviewer or user_id=p_actor)
 and is_suspended=false for update;
 if not found then raise insufficient_privilege; end if;
 select * into p from org07.profile where org=o.id;
 if op in ('detail','file','decide','more') then
  select * into r from org07.requests where ref=(x->>'ref')::uuid and org=o.id
    and (reviewer or applicant=p_actor) for update;
  if not found then raise insufficient_privilege; end if;
  if op='file' then
   if r.files[(x->>'index')::integer] is null then raise insufficient_privilege; end if;
   insert into org07.audit(ref,actor,action,note) values(r.ref,p_actor,'file',x->>'index');
   return to_jsonb(r.files[(x->>'index')::integer]);
  end if;
 end if;
 if reviewer then
  if op='decide' then
   if (x->>'revision')::integer is distinct from r.revision or next_state is null or
    not ((r.state='pending' and next_state in ('verified','more','refused')) or
         (r.state='verified' and next_state='withdrawn')) or
    (next_state<>'verified' and why is null) or length(why)>500 or length(x->>'note')>1000
    or r.applicant<>o.user_id or o.user_id=p_actor or r.kind is distinct from p.kind
    or not exists(select from public.profiles where id=o.user_id and is_active and role='organizer')
    then raise exception 'decision'; end if;
   update org07.requests set state=next_state,reason=why,changed=clock_timestamp(),revision=revision+1,
    validated=case when next_state='verified' then clock_timestamp() else validated end
    where ref=r.ref returning * into r;
   insert into org07.audit values(r.ref,p_actor,next_state,default,why,x->>'note');
  elsif op<>'detail' then raise insufficient_privilege; end if;
  return (to_jsonb(r)-'files'-'applicant')||jsonb_build_object('count',cardinality(r.files),'name',o.name,
   'description',o.description,'city',p.city,'logo',o.logo_url,
   'history',(select jsonb_agg(a order by happened) from org07.audit a where a.ref=r.ref));
 end if;
 if op in ('identity','location','links','brand','submit','more') then
  if x->>'version' is distinct from to_jsonb(o)->>'updated_at' then raise exception 'stale'; end if;
  insert into org07.profile(org) values(o.id) on conflict do nothing;
  select * into p from org07.profile where org=o.id for update;
  case op
   when 'identity' then
    if coalesce(length(btrim(x->>'name')),0) not between 2 and 120 or length(x->>'description')>500
     or concat(x->>'name',x->>'description') ~ '[<>]' then raise exception 'identity'; end if;
    if (o.name is distinct from x->>'name' or p.kind is distinct from x->>'kind' or x->>'legal'='true')
     and x->>'confirm' is distinct from 'true' and exists(select from org07.requests where org=o.id
      and state in ('verified','pending','more')) then raise exception 'renew'; end if;
    update org07.profile set kind=x->>'kind',sectors=array(select jsonb_array_elements_text(x->'sectors')),
     published_description=true,legal_revision=legal_revision+case when x->>'legal'='true' then 1 else 0 end where org=o.id;
    update public.organizers set name=x->>'name',description=x->>'description' where id=o.id;
   when 'location' then update org07.profile set city=x->>'city' where org=o.id;
   when 'links' then
    update org07.profile set links=x->'links' where org=o.id;
    update public.organizers set website=x#>>'{links,Site internet}' where id=o.id;
   when 'brand' then
    if x?'logo' then update public.organizers set logo_url=x->>'logo' where id=o.id; end if;
    if x?'cover' then update org07.profile set cover=x->>'cover' where org=o.id; end if;
   else
    docs:=array(select jsonb_array_elements_text(x->'files'));
    if p.kind is null or x->>'kind' is distinct from p.kind or x->>'certified' is distinct from 'true'
     or cardinality(docs)<>(case when p.kind in ('company','association','public') then 2 else 1 end)
     or exists(select from unnest(docs) f where f is null or f !~ ('^'||o.id||'/[a-f0-9-]{36}[.](png|jpg|pdf)$'))
     then raise exception 'proof'; end if;
    if op='submit' then
     insert into org07.requests(org,applicant,kind,files) values(o.id,p_actor,p.kind,docs) returning * into r;
    else
     if r.state<>'more' or r.revision is distinct from (x->>'revision')::integer then raise exception 'stale'; end if;
     update org07.requests set state='pending',files=files||docs,revision=revision+1,changed=clock_timestamp(),reason=null
     where ref=r.ref returning * into r;
    end if;
    insert into org07.audit(ref,actor,action) values(r.ref,p_actor,op);
  end case;
  update public.organizers set updated_at=clock_timestamp() where id=o.id returning * into o;
  select * into p from org07.profile where org=o.id;
 elsif op is distinct from 'read' then raise insufficient_privilege; end if;
 return jsonb_build_object('id',o.id,'name',o.name,'description',coalesce(o.description,''),'logo',o.logo_url,
  'version',o.updated_at,'kind',coalesce(p.kind,''),'city',coalesce(p.city,''),'cover',p.cover,
  'sectors',coalesce(p.sectors,'{}'),'links',coalesce(p.links,jsonb_strip_nulls(jsonb_build_object('Site internet',o.website))),
  'requests',(select coalesce(jsonb_agg((to_jsonb(a)-'files'-'applicant'-'org')||
   jsonb_build_object('count',cardinality(a.files),'steps',(select jsonb_agg(jsonb_build_object('action',h.action,
   'date',h.happened,'reason',h.reason) order by happened) from org07.audit h where h.ref=a.ref and action<>'file'))
   order by submitted desc),'[]') from org07.requests a where a.org=o.id and a.applicant=p_actor));
end $$;
revoke all on function public.org07_manage(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.org07_manage(uuid,text,jsonb) to service_role;
