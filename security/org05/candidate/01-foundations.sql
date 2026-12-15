-- ORG05 additive private foundations; no existing table changes.
create schema org05;
revoke all on schema org05 from public,anon,authenticated,service_role;
create table org05.invitations (
 id uuid primary key default gen_random_uuid(),
 organizer_id uuid not null references public.organizers(id) on delete cascade,
 issuer_id uuid references public.profiles(id) on delete set null,
 name text not null check(char_length(btrim(name)) between 1 and 200),
 email text not null check(email=lower(btrim(email)) and char_length(email) between 3 and 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 token_hash bytea not null unique check(octet_length(token_hash)=32),
 version integer not null default 1 check(version>0),
 status text not null default 'pending' check(status in ('pending','cancelled','accepted')),
 delivery text not null default 'not_sent' check(delivery in ('not_sent','sent','failed','unknown')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default (clock_timestamp()+interval '48 hours'),
 last_sent_at timestamptz not null default clock_timestamp(),
 accepted_at timestamptz,
 staff_id uuid references public.staff_accounts(id) on delete set null,
 check((status='accepted')=(accepted_at is not null))
);
create index org05_invitations_org on org05.invitations(organizer_id,created_at desc);
create unique index org05_pending_email on org05.invitations(organizer_id,email) where status='pending';
create table org05.attempts (
 id uuid primary key default gen_random_uuid(),
 invitation_id uuid references org05.invitations(id) on delete set null,
 organizer_id uuid not null references public.organizers(id) on delete cascade,
 email text not null,
 request_id uuid not null,
 kind text not null check(kind in ('create','resend')),
 created_at timestamptz not null default clock_timestamp(),
 unique(organizer_id,request_id)
);
create index org05_attempts_org_time on org05.attempts(organizer_id,created_at);
create index org05_attempts_email_time on org05.attempts(email,created_at);
create table org05.audit (
 id uuid primary key default gen_random_uuid(),
 invitation_id uuid references org05.invitations(id) on delete set null,
 organizer_id uuid not null references public.organizers(id) on delete cascade,
 actor_id uuid references public.profiles(id) on delete set null,
 action text not null check(action in ('create','resend','cancel','accept','delivery','expire')),
 created_at timestamptz not null default clock_timestamp()
);
alter table org05.invitations enable row level security;
alter table org05.invitations force row level security;
alter table org05.attempts enable row level security;
alter table org05.attempts force row level security;
alter table org05.audit enable row level security;
alter table org05.audit force row level security;
revoke all on all tables in schema org05 from public,anon,authenticated,service_role;
-- No RPC or client access until the complete authorization path is reviewed.
