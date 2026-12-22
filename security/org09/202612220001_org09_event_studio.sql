-- ORG09: additive. Apply to Supabase Test only until the Principal release is approved.
begin;

alter table public.events add column studio_content jsonb;

create function public.org09_studio_valid(p_event uuid, p_content jsonb)
returns boolean language plpgsql immutable security invoker
set search_path = pg_catalog, public
as $$
declare item jsonb; p text;
begin
  if p_content is null then return true; end if;
  if jsonb_typeof(p_content) <> 'object'
     or p_content->>'version' is distinct from '1'
     or (p_content - array['version','coverPath','gallery','artists','activities','schedule']) <> '{}'::jsonb
     or jsonb_typeof(p_content->'gallery') is distinct from 'array'
     or jsonb_typeof(p_content->'artists') is distinct from 'array'
     or jsonb_typeof(p_content->'activities') is distinct from 'array'
     or jsonb_typeof(p_content->'schedule') is distinct from 'object' then return false;
  end if;
  if jsonb_array_length(p_content->'gallery') > 10
     or jsonb_array_length(p_content->'artists') > 30
     or jsonb_array_length(p_content->'activities') > 200 then return false; end if;
  p := p_content->>'coverPath';
  if p is not null and (split_part(p,'/',1) <> p_event::text or
     p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$') then return false; end if;
  for item in select value from jsonb_array_elements(p_content->'gallery') loop
    if jsonb_typeof(item) <> 'object' or
       (item - array['id','path','caption','year']) <> '{}'::jsonb then return false; end if;
    p := item->>'path';
    if p is null or split_part(p,'/',1) <> p_event::text or
       p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$' then return false; end if;
  end loop;
  for item in select value from jsonb_array_elements(p_content->'artists') loop
    if jsonb_typeof(item) <> 'object' or
       (item - array['id','name','role','bio','social','headliner','kind','portraitPath']) <> '{}'::jsonb then return false; end if;
    p := item->>'portraitPath';
    if p is not null and (split_part(p,'/',1) <> p_event::text or
       p !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$') then return false; end if;
  end loop;
  return true;
end $$;

alter table public.events add constraint org09_studio_content_valid
  check (public.org09_studio_valid(id, studio_content));

create function public.org09_media_referenced(p_content jsonb, p_name text)
returns boolean language sql immutable security invoker
set search_path = pg_catalog, public
as $$
  select coalesce(p_content->>'coverPath' = p_name, false)
    or exists(select 1 from jsonb_array_elements(coalesce(p_content->'gallery','[]'::jsonb)) x
              where x->>'path' = p_name)
    or exists(select 1 from jsonb_array_elements(coalesce(p_content->'artists','[]'::jsonb)) x
              where x->>'portraitPath' = p_name)
$$;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('org09-event-media','org09-event-media',false,5242880,array['image/webp']);

-- Object names are event UUID / random UUID.webp. The event owner may read
-- drafts; other readers may sign only objects referenced by a published event.
create policy org09_media_read on storage.objects for select to anon, authenticated
using (
  bucket_id = 'org09-event-media' and exists (
    select 1 from public.events e
    where e.id::text = split_part(storage.objects.name,'/',1)
      and ((e.status = 'published' and public.org09_media_referenced(e.studio_content,storage.objects.name))
        or exists (select 1 from public.organizers o
                   where o.id=e.organizer_id and o.user_id=(select auth.uid())))
  )
);
create policy org09_media_insert on storage.objects for insert to authenticated
with check (
  bucket_id = 'org09-event-media'
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.webp$'
  and exists (select 1 from public.events e join public.organizers o on o.id=e.organizer_id
              where e.id::text=split_part(storage.objects.name,'/',1) and o.user_id=(select auth.uid())
                and e.status in ('draft','published'))
);
create policy org09_media_delete on storage.objects for delete to authenticated
using (
  bucket_id = 'org09-event-media'
  and exists (select 1 from public.events e join public.organizers o on o.id=e.organizer_id
              where e.id::text=split_part(storage.objects.name,'/',1) and o.user_id=(select auth.uid())
                and not public.org09_media_referenced(e.studio_content,storage.objects.name))
);

-- The legacy public bucket stays readable for historical URLs. New writes to
-- that bucket must remain inside the authenticated user's existing prefix.
alter policy auth_insert_events on storage.objects
  with check (bucket_id='events' and auth.role()='authenticated'
    and split_part(storage.objects.name,'/',1)=(select auth.uid())::text);
alter policy auth_update_events on storage.objects
  using (bucket_id='events' and auth.role()='authenticated'
    and split_part(storage.objects.name,'/',1)=(select auth.uid())::text)
  with check (bucket_id='events' and auth.role()='authenticated'
    and split_part(storage.objects.name,'/',1)=(select auth.uid())::text);
alter policy auth_delete_events on storage.objects
  using (bucket_id='events' and auth.role()='authenticated'
    and split_part(storage.objects.name,'/',1)=(select auth.uid())::text);
commit;
