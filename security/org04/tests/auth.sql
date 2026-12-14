-- Local only. Never install the simulated Auth schema on Supabase.
create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default clock_timestamp(),not_after timestamptz);
alter table auth.sessions enable row level security;
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;

create role authenticator nologin noinherit;
