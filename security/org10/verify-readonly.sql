-- Read-only post-synchronization checks. Run only on an authorized project.
select version,name from supabase_migrations.schema_migrations
  where name like 'org10_%' order by version;
select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='org10' and c.relkind='r' order by c.relname;
select policyname,permissive,roles,cmd from pg_policies
  where schemaname='public' and policyname='org10_ticket_type_visibility';
select has_function_privilege('anon','public.org10_free_order(uuid,jsonb,uuid,boolean)','execute') as anon_issue,
  has_function_privilege('authenticated','public.org10_save_ticketing(uuid,timestamptz,jsonb,jsonb)','execute') as owner_rpc,
  has_schema_privilege('authenticated','org10','usage') as private_schema;
select tgname,tgenabled from pg_trigger where tgname in (
  'org10_event_guard','org10_type_guard','org10_ticket_guard','org10_capacity_write_guard','org10_entitlements_guard'
) order by tgname;
