-- Additional guards for the additive ORG09 payload. Legacy rows remain intact.
begin;
create function public.org09_studio_shape(p jsonb)
returns boolean language plpgsql immutable security invoker
set search_path = pg_catalog, public
as $$
declare a jsonb; ref jsonb;
begin
  if p is null then return true; end if;
  if jsonb_typeof(p->'schedule') is distinct from 'object'
     or ((p->'schedule') - array['kind','days','doors','end','nextDay']) <> '{}'::jsonb
     or (p->'schedule' ? 'days' and jsonb_typeof(p->'schedule'->'days') <> 'array')
     or jsonb_typeof(p->'activities') is distinct from 'array' then return false; end if;
  for a in select value from jsonb_array_elements(coalesce(p->'schedule'->'days','[]'::jsonb)) loop
    if jsonb_typeof(a) <> 'object' or (a - array['date','start','doors','end','nextDay']) <> '{}'::jsonb then return false; end if;
  end loop;
  for a in select value from jsonb_array_elements(p->'activities') loop
    if jsonb_typeof(a) <> 'object' or
       (a - array['id','name','date','start','end','nextDay','stage','type','artistIds','description','change','previous']) <> '{}'::jsonb
       or jsonb_typeof(a->'artistIds') is distinct from 'array' then return false; end if;
    for ref in select value from jsonb_array_elements(a->'artistIds') loop
      if jsonb_typeof(ref) <> 'string' or not exists (
        select 1 from jsonb_array_elements(p->'artists') artist where artist->>'id'=ref#>>'{}'
      ) then return false; end if;
    end loop;
  end loop;
  return true;
end $$;
alter table public.events add constraint org09_studio_shape_valid check (public.org09_studio_shape(studio_content));

create function public.org09_publication_guard()
returns trigger language plpgsql security invoker
set search_path = pg_catalog, public
as $$
declare media text;
begin
  if new.studio_content is null or new.status <> 'published' then return new; end if;
  if nullif(btrim(new.title),'') is null or nullif(btrim(new.description),'') is null
     or new.start_at is null or new.end_at is null or new.end_at <= new.start_at
     or (nullif(new.studio_content->>'coverPath','') is null and nullif(btrim(new.image_url),'') is null)
     or not exists (select 1 from public.ticket_types t where t.event_id=new.id and t.is_active and t.stock_total>0)
  then raise exception 'Incomplete ORG09 publication' using errcode='22023'; end if;
  if tg_op='INSERT' or (old.status='draft' and new.status='published') then
    if new.start_at < now() then raise exception 'Past ORG09 publication' using errcode='22023'; end if;
  end if;
  for media in
    select new.studio_content->>'coverPath'
    union all select x->>'path' from jsonb_array_elements(new.studio_content->'gallery') x
    union all select x->>'portraitPath' from jsonb_array_elements(new.studio_content->'artists') x
  loop
    if media is not null and not exists (
      select 1 from storage.objects o where o.bucket_id='org09-event-media' and o.name=media
    ) then raise exception 'Missing ORG09 media' using errcode='22023'; end if;
  end loop;
  return new;
end $$;
create trigger org09_publication_guard
before insert or update of studio_content,status,title,description,start_at,end_at,image_url on public.events
for each row execute function public.org09_publication_guard();
commit;
