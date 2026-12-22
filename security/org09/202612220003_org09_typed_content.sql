-- Enforce the studio contract for direct database writes as well as API writes.
begin;
create function public.org09_json_text(v jsonb, max_length integer)
returns boolean language sql immutable security invoker set search_path=pg_catalog
as $$ select v is null or (jsonb_typeof(v)='string' and char_length(v#>>'{}')<=max_length) $$;

create function public.org09_studio_typed(p jsonb)
returns boolean language plpgsql immutable security invoker set search_path=pg_catalog,public
as $$
declare item jsonb; k text; ids text[]; kind text;
begin
  if p is null then return true; end if;
  if jsonb_typeof(p->'gallery') is distinct from 'array'
    or jsonb_typeof(p->'artists') is distinct from 'array'
    or jsonb_typeof(p->'activities') is distinct from 'array'
    or jsonb_typeof(p->'schedule') is distinct from 'object' then return false; end if;
  if not public.org09_json_text(p->'coverPath',78) then return false; end if;
  foreach kind in array array['gallery','artists','activities'] loop
    ids:=array[]::text[];
    for item in select value from jsonb_array_elements(p->kind) loop
      if jsonb_typeof(item) is distinct from 'object'
        or jsonb_typeof(item->'id') is distinct from 'string'
        or length(item->>'id') not between 1 and 80
        or item->>'id'=any(ids) then return false; end if;
      ids:=array_append(ids,item->>'id');
      if kind='gallery' then
        if not public.org09_json_text(item->'path',78) or not public.org09_json_text(item->'caption',150)
          or not public.org09_json_text(item->'year',4) then return false; end if;
      elsif kind='artists' then
        if jsonb_typeof(item->'name') is distinct from 'string' or length(item->>'name')>100
          or not public.org09_json_text(item->'role',100) or not public.org09_json_text(item->'bio',1000)
          or not public.org09_json_text(item->'social',500) or not public.org09_json_text(item->'portraitPath',78)
          or (item ? 'kind' and coalesce(item->>'kind','') not in ('artist','speaker'))
          or (item ? 'headliner' and jsonb_typeof(item->'headliner')<>'boolean') then return false; end if;
        if coalesce(item->>'social','')<>'' and item->>'social' !~ '^https://[^/@[:space:]]+([/?#]|$)' then return false; end if;
      else
        if jsonb_typeof(item->'name') is distinct from 'string' or length(item->>'name')>150
          or jsonb_typeof(item->'date') is distinct from 'string' or length(item->>'date')>10
          or jsonb_typeof(item->'start') is distinct from 'string' or length(item->>'start')>8
          or not public.org09_json_text(item->'end',8) or not public.org09_json_text(item->'stage',100)
          or not public.org09_json_text(item->'type',100) or not public.org09_json_text(item->'description',500)
          or not public.org09_json_text(item->'previous',150)
          or (item ? 'nextDay' and jsonb_typeof(item->'nextDay')<>'boolean')
          or (item ? 'change' and coalesce(item->>'change','') not in ('new','time','stage','replacement','cancelled'))
          or jsonb_typeof(item->'artistIds') is distinct from 'array' then return false; end if;
      end if;
    end loop;
  end loop;
  if (select count(*) from jsonb_array_elements(p->'artists') a where a->>'headliner'='true')>1 then return false; end if;
  item:=p->'schedule';
  if not public.org09_json_text(item->'doors',8) or not public.org09_json_text(item->'end',8)
    or (item ? 'nextDay' and jsonb_typeof(item->'nextDay')<>'boolean')
    or (item ? 'kind' and coalesce(item->>'kind','') not in ('single','multi','recurring'))
    or (item ? 'days' and jsonb_typeof(item->'days')<>'array') then return false; end if;
  if item ? 'days' then
    if jsonb_array_length(item->'days')>30 then return false; end if;
    for item in select value from jsonb_array_elements(item->'days') loop
      if jsonb_typeof(item->'date') is distinct from 'string' or jsonb_typeof(item->'start') is distinct from 'string'
        or not public.org09_json_text(item->'doors',8) or not public.org09_json_text(item->'end',8)
        or (item ? 'nextDay' and jsonb_typeof(item->'nextDay')<>'boolean') then return false; end if;
    end loop;
  end if;
  return true;
end $$;
alter table public.events add constraint org09_studio_typed_valid check (public.org09_studio_typed(studio_content));

create function public.org09_content_publication_guard()
returns trigger language plpgsql security invoker set search_path=pg_catalog,public
as $$
declare a jsonb; starts timestamptz; ends timestamptz;
begin
  if new.studio_content is null or new.status<>'published' then return new; end if;
  for a in select value from jsonb_array_elements(new.studio_content->'artists') loop
    if nullif(btrim(a->>'name'),'') is null then raise exception 'Incomplete ORG09 artist' using errcode='22023'; end if;
  end loop;
  for a in select value from jsonb_array_elements(new.studio_content->'activities') loop
    if nullif(btrim(a->>'name'),'') is null or (a->>'date') !~ '^\d{4}-\d{2}-\d{2}$'
      or (a->>'start') !~ '^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$' then
      raise exception 'Incomplete ORG09 activity' using errcode='22023'; end if;
    starts:=((a->>'date')||'T'||(a->>'start'))::timestamp at time zone coalesce(new.timezone,'Africa/Abidjan');
    if starts<new.start_at or starts>new.end_at then raise exception 'ORG09 activity outside event' using errcode='22023'; end if;
    if nullif(a->>'end','') is not null then
      ends:=(((a->>'date')::date + case when a->>'nextDay'='true' then 1 else 0 end)::text||'T'||(a->>'end'))::timestamp at time zone coalesce(new.timezone,'Africa/Abidjan');
      if ends<=starts or ends>new.end_at then raise exception 'Invalid ORG09 activity end' using errcode='22023'; end if;
    end if;
  end loop;
  return new;
end $$;
create trigger org09_content_publication_guard before insert or update of studio_content,status,start_at,end_at,timezone
on public.events for each row execute function public.org09_content_publication_guard();
commit;
