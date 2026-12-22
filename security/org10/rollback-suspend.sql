-- Manual, authorized incident procedure only. Never run automatically.
begin;
do $gate$
begin
  if current_setting('looga.org10.rollback',true) is distinct from 'suspend-managed-sales'
    then raise insufficient_privilege; end if;
  perform pg_advisory_xact_lock(406017);
end $gate$;
create table if not exists org10.rollback_snapshot (
  ticket_type_id uuid primary key,
  config jsonb not null,
  captured_at timestamptz not null default clock_timestamp()
);
alter table org10.rollback_snapshot enable row level security;
revoke all on org10.rollback_snapshot from public,anon,authenticated,service_role;
insert into org10.rollback_snapshot(ticket_type_id,config)
  select id,org10_config from public.ticket_types where org10_config is not null
  on conflict do nothing;
update public.ticket_types t set org10_config=t.org10_config||'{"suspended":true}'::jsonb
  from org10.rollback_snapshot s where s.ticket_type_id=t.id
    and t.org10_config=s.config;
commit;
