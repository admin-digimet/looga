create schema org08;
revoke all on schema org08 from public,anon,authenticated,service_role;
create table org08.preferences(actor uuid primary key, settings jsonb not null default '{}',revision int not null default 0);
create table org08.campaigns(
 id uuid primary key, author uuid not null, revision int not null default 1,
 title text not null check(length(trim(title)) between 1 and 100), body text not null check(length(trim(body)) between 1 and 1500),
 audience text not null check(audience in ('owners','verified','unverified','selected','agents')),
 targets uuid[] not null, important boolean not null, destination text not null check(destination in ('message','account','events','settings')),
 topic text not null check(topic in ('news','info','maintenance','incident','important','custom')),
 state text not null default 'draft' check(state in ('draft','scheduled','live','withdrawn')),
 due timestamptz, published timestamptz,created timestamptz default now(),
 check(audience<>'selected' or cardinality(targets) between 1 and 200),
 check(audience<>'agents' or destination in ('message','account')));
create table org08.notifications(
 id bigint generated always as identity primary key, unique_key text not null unique,
 kind text not null, category text not null check(category in ('sales','events','finance','team','security','looga')),
 title text not null,body text not null,destination text not null check(destination in ('event','edit','tickets','statistics','events','wallet','team','account','settings','message')),
 ref uuid,important boolean not null,created timestamptz not null default clock_timestamp(),expires timestamptz not null,
 campaign uuid references org08.campaigns);
create table org08.recipients(
 actor uuid not null,notice bigint references org08.notifications on delete cascade,org uuid,agent boolean not null,
 read_at timestamptz,archived timestamptz,primary key(actor,notice),check(archived is null or read_at is not null));
create index org08_unread on org08.recipients(actor,notice) where read_at is null;
create index org08_campaign on org08.notifications(campaign) where campaign is not null;
create index org08_expiry on org08.notifications(expires);
create table org08.audit(id bigint generated always as identity primary key,actor uuid,action text not null,ref uuid,at_time timestamptz default now());
create table org08.outbox(k text primary key,kind text not null,ref uuid not null,org uuid,actor uuid,due timestamptz not null,stamp timestamptz,attempt int default 0,err text);
create index org08_due on org08.outbox(due);
create table org08.once_only(k text primary key,at_time timestamptz default now());
create table org08.orders(org uuid,event uuid,order_key text,actor uuid,at_time timestamptz,group_at timestamptz,primary key(event,order_key));
create index org08_groups on org08.orders(group_at,actor) where group_at is not null;
do $$declare t text;begin
 foreach t in array array['preferences','campaigns','notifications','recipients','audit','outbox','once_only','orders'] loop
 execute format('alter table org08.%I enable row level security',t);
 execute format('alter table org08.%I force row level security',t);
 end loop;
end$$;
revoke all on all tables in schema org08 from public,anon,authenticated,service_role;
revoke all on all sequences in schema org08 from public,anon,authenticated,service_role;
-- Only the opaque invalidation counter is published.
create table public.org08_signal(actor uuid primary key,version uuid not null);
alter table public.org08_signal enable row level security;
alter table public.org08_signal force row level security;
revoke all on public.org08_signal from public,anon,authenticated,service_role;
grant select on public.org08_signal to authenticated;
create policy org08_self on public.org08_signal for select to authenticated using(actor=(select auth.uid()));
alter publication supabase_realtime add table public.org08_signal;
create function org08.ping(u uuid) returns void language sql set search_path='' as $$
 insert into public.org08_signal values(u,gen_random_uuid()) on conflict(actor) do update set version=excluded.version
$$;
create function org08.allowed(u uuid,o uuid,agent boolean) returns boolean language sql stable set search_path='' as $$
 select exists(select from public.profiles p where p.id=u and p.is_active and
 case when agent then p.role='staff' and exists(select from public.staff_accounts a join public.organizers g on g.id=a.organizer_id
 join public.profiles owner on owner.id=g.user_id where a.user_id=u and a.is_active and not g.is_suspended and g.is_approved and owner.is_active and owner.role='organizer' and (o is null or g.id=o))
 else p.role='organizer' and exists(select from public.organizers g where g.user_id=u and not g.is_suspended and (o is null or g.id=o)) end)
$$;
create function org08.emit(k text,typ text,cat text,t text,b text,d text,o uuid,refid uuid default null,u uuid default null,agent boolean default false,mandatory boolean default false,cid uuid default null)
returns void language plpgsql set search_path='' as $$
declare n bigint;
begin
 if u is null and not agent then select user_id into u from public.organizers where id=o;end if;
 if not org08.allowed(u,o,agent) or (agent and (cat not in ('team','security','looga') or d not in ('account','message'))) then return;end if;
 if not mandatory and exists(select from org08.preferences where actor=u and settings->>cat='false') then return;end if;
 insert into org08.notifications(unique_key,kind,category,title,body,destination,ref,important,expires,campaign)
 values(k,typ,cat,t,b,d,refid,mandatory,now()+case when cat in ('finance','security') or cid is not null then interval '12 months' else interval '90 days' end,cid)
 on conflict(unique_key) do nothing returning id into n;
 if n is null and cid is not null then select id into n from org08.notifications where campaign=cid and unique_key=k;end if;
 if n is null then return;end if;
 insert into org08.recipients(actor,notice,org,agent) values(u,n,o,agent) on conflict do nothing;
 if found then perform org08.ping(u);end if;
end$$;
create function public.org08_inbox(op text default 'list',x jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); staff boolean; result jsonb; prefs jsonb; ver int; f text:=coalesce(x->>'state','all'); c text:=coalesce(x->>'category',''); q text:=trim(coalesce(x->>'q','')); nid bigint:=(x->>'id')::bigint;
begin
 perform org04.session_id(false);
 select role='staff' into staff from public.profiles where id=u;
 if not org08.allowed(u,null,staff) then raise insufficient_privilege;end if;
 if op='preferences' then
  if not (x->>'key'=any(array['sales','events','team','looga','finance','frequency'])) or x->>'key' is null or x->>'value' is null
   or (case when x->>'key'='frequency' then x->>'value' not in ('instant','group','off') else jsonb_typeof(x->'value')<>'boolean' end)
   then raise exception 'invalid';end if;
  insert into org08.preferences(actor) values(u) on conflict do nothing;
  update org08.preferences set settings=jsonb_set(settings,array[x->>'key'],x->'value'),revision=revision+1
    where actor=u and revision=(x->>'revision')::int;
  if not found then raise serialization_failure;end if;
  perform org08.ping(u);
 elsif op in ('read','unread','archive','restore','all') then
  update org08.recipients r set read_at=case when op='unread' then null else coalesce(read_at,now()) end,
    archived=case when op='archive' then now() when op='restore' then null else archived end
  from org08.notifications n where r.actor=u and r.agent=staff and org08.allowed(u,r.org,staff) and n.id=r.notice and n.expires>now()
   and (n.campaign is null or exists(select from org08.campaigns where id=n.campaign and state='live'))
   and (case when op='all' then read_at is null else r.notice=nid and (op<>'unread' or archived is null) end);
  if not found and op<>'all' then raise insufficient_privilege;end if;
  if op='read' then
   select jsonb_build_object('dest',case when n.ref is null or exists(select from public.events e where e.id=n.ref and e.organizer_id=r.org) then n.destination end,'ref',n.ref)
    into result from org08.notifications n join org08.recipients r on r.notice=n.id where n.id=nid and r.actor=u;
  end if;
  perform org08.ping(u);
  return coalesce(result,'{}');
 elsif op is distinct from 'list' then raise insufficient_privilege;
 end if;
 select settings,revision into prefs,ver from org08.preferences where actor=u;
 with visible as materialized (
  select n.id,n.title,n.body,n.category,n.important,n.created,n.kind,n.destination,r.read_at,r.archived
  from org08.recipients r join org08.notifications n on n.id=r.notice
  where r.actor=u and r.agent=staff and org08.allowed(u,r.org,staff) and n.expires>now()
  and (n.campaign is null or exists(select from org08.campaigns where id=n.campaign and state='live'))
 ), batch as (
  select v.*,v.id::text as cursor_id from visible v where (f='archive')=(archived is not null)
    and (f<>'unread' or read_at is null) and (f<>'read' or read_at is not null)
    and (c='' or category=c) and (q='' or strpos(lower(title||' '||body),lower(left(q,100)))>0)
    and (x->>'before' is null or id<(x->>'before')::bigint) order by id desc limit 20
 ) select jsonb_build_object('uid',u,'agent',staff,'settings',coalesce(prefs,'{}'),'revision',coalesce(ver,0),
 'unread',(select count(*) from visible where read_at is null),'items',coalesce((select jsonb_agg(to_jsonb(batch)-'id' order by id desc) from batch),'[]')) into result;
 return result;
end$$;
revoke all on all functions in schema org08 from public,anon,authenticated,service_role;
revoke all on function public.org08_inbox(text,jsonb) from public,anon,service_role;
grant execute on function public.org08_inbox(text,jsonb) to authenticated;
