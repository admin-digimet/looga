-- No public sign-up may select a role, even via legacy metadata.
set local lock_timeout='3s';
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,name,role)
 values(new.id,coalesce(new.raw_user_meta_data->>'name',split_part(new.email,'@',1)),'user')
 on conflict(id) do nothing;
 return new;
end$$;
revoke all on function public.handle_new_user() from public,anon,authenticated;
-- Gate the existing single-use intent with a server-only Auth attribute.
create function auth01.guard_signup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from auth.users u where u.id=new.id and u.raw_app_meta_data->>'auth01_email_unverified'='true')
 or (new.raw_user_meta_data ? 'auth01_intent') is not true then raise insufficient_privilege; end if;
 return new;
end$$;
revoke all on function auth01.guard_signup() from public,anon,authenticated,service_role;
create constraint trigger auth01_guard after insert on auth.users deferrable initially deferred for each row
 when (new.raw_user_meta_data ? 'auth01_intent' or new.raw_app_meta_data ? 'auth01_email_unverified')
 execute function auth01.guard_signup();
do $$begin
 if has_schema_privilege('anon','public','create') or has_schema_privilege('authenticated','public','create') or to_regclass('public.journal') is null then raise exception 'unsafe public schema'; end if;
end$$;
alter function public.handle_new_user() set search_path=pg_catalog,public,pg_temp;
