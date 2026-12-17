-- Application server prepares a short-lived single-use intent. No password or OTP.
set local lock_timeout='3s';
create schema auth01;
revoke all on schema auth01 from public,anon,authenticated,service_role;
alter table acc01.personal add column contact_phone text check(contact_phone ~ '^\+[1-9][0-9]{7,14}$');
alter table org07.profile add column country_code text check(country_code='CI');
create table auth01.intent(
 id uuid primary key default gen_random_uuid(),
 email text unique not null,
 family text not null, given_names text not null, birth date not null, phone text not null,
 terms_version text, privacy_version text, accepted_at timestamptz,
 brand text not null check(length(trim(brand)) between 2 and 100),
 kind text not null, city text not null,
 expires timestamptz not null default now()+interval '3 minutes'
);
alter table auth01.intent enable row level security;
alter table auth01.intent force row level security;
revoke all on auth01.intent from public,anon,authenticated,service_role;
create function public.auth01_prepare(x jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare k uuid;
begin
 delete from auth01.intent where expires<=now();
 if x->>'country' is distinct from 'CI' or (x->>'birth')::date > (now() at time zone 'Africa/Abidjan' - interval '18 years')::date
 or x->>'phone' !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'invalid'; end if;
 insert into auth01.intent(email,family,given_names,birth,phone,brand,kind,city,terms_version,privacy_version,accepted_at)
 values(lower(x->>'email'),x->>'family',x->>'given',(x->>'birth')::date,x->>'phone',x->>'brand',x->>'kind',x->>'city',x->>'terms',x->>'privacy',case when x->>'terms' is not null and x->>'privacy' is not null then now() end)
 on conflict(email) do nothing returning id into k;
 return k;
end$$;
create function public.auth01_cancel(k uuid) returns void language sql security definer set search_path='' as $$
 delete from auth01.intent where id=k
$$;
create table auth01.acceptance(
 actor uuid primary key, terms_version text not null, privacy_version text not null, accepted_at timestamptz not null
);
alter table auth01.acceptance enable row level security;
alter table auth01.acceptance force row level security;
revoke all on auth01.acceptance from public,anon,authenticated,service_role;
create function auth01.finish() returns trigger language plpgsql security definer set search_path='' as $$
declare i auth01.intent; o uuid;
begin
 delete from auth01.intent where id=(new.raw_user_meta_data->>'auth01_intent')::uuid
 and email=lower(new.email) and expires>clock_timestamp() returning * into strict i;
 update public.profiles set name=i.given_names||' '||i.family,role='organizer'
 where id=new.id and role='user' and is_active;
 if not found or not exists(select from public.profiles where id=new.id and role='organizer') then raise insufficient_privilege; end if;
 insert into acc01.personal(actor,family,given_names,birth,contact_phone)
 values(new.id,i.family,i.given_names,i.birth,i.phone);
 insert into public.organizers(user_id,name,is_approved,is_suspended)
 values(new.id,i.brand,false,false) returning id into o;
 insert into org07.profile(org,kind,city,country_code) values(o,i.kind,i.city,'CI');
 if i.accepted_at is not null then
  insert into auth01.acceptance values(new.id,i.terms_version,i.privacy_version,i.accepted_at);
 end if;
 return null;
end$$;
-- Runs after on_auth_user_created, in the same transaction.
create trigger zz_auth01_signup after insert on auth.users for each row
 when (new.raw_user_meta_data ? 'auth01_intent') execute function auth01.finish();
create function public.auth01_contact() returns text language plpgsql security definer set search_path='' as $$
begin
 perform org04.session_id(false);
 return (select a.contact_phone from acc01.personal a join public.profiles p on p.id=a.actor
 where a.actor=auth.uid() and p.is_active and p.role='organizer');
end$$;
revoke all on function auth01.finish(),public.auth01_prepare(jsonb),public.auth01_cancel(uuid),public.auth01_contact() from public,anon,authenticated,service_role;
grant execute on function public.auth01_prepare(jsonb),public.auth01_cancel(uuid) to service_role;
grant execute on function public.auth01_contact() to authenticated;
select cron.schedule('auth01-expired','*/10 * * * *','delete from auth01.intent where expires<=now()');
-- public.fn_log_organizer_register resolves journal using the caller's path.
do $$begin
 if has_schema_privilege('anon','public','create') or has_schema_privilege('authenticated','public','create') or to_regclass('public.journal') is null then raise exception 'unsafe public schema';end if;
end$$;
alter function auth01.finish() set search_path=pg_catalog,public,pg_temp;
