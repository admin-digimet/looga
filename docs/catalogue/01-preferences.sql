-- Additive, single migration transaction. Fail on unexpected existing relation.
create table public.catalog_preferences (
 user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 enabled boolean not null default true,
 categories text[] not null default '{}' check (cardinality(categories)<=4 and categories <@ array['soirees','concerts','festival','autre']),
 cities text[] not null default '{}' check (cardinality(cities)<=3 and cities <@ array['Abidjan','Grand-Bassam','Assinie']),
 use_favorites boolean not null default false,
 use_purchases boolean not null default false
);
alter table public.catalog_preferences enable row level security;
alter table public.catalog_preferences force row level security;
revoke all on public.catalog_preferences from public,anon,authenticated,service_role;
grant select,insert,update on public.catalog_preferences to authenticated;
create policy read_self on public.catalog_preferences for select to authenticated using(user_id=(select auth.uid()));
create policy insert_self on public.catalog_preferences for insert to authenticated with check(user_id=(select auth.uid()));
create policy update_self on public.catalog_preferences for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
