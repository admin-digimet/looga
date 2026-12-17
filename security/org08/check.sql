begin read only;
select version,name from supabase_migrations.schema_migrations where name like 'org08%' order by version;
select relname,relrowsecurity,relforcerowsecurity,relacl from pg_class where relnamespace=to_regnamespace('org08') and relkind='r';
select n.nspname,proname,md5(pg_get_functiondef(p.oid)),proacl,proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='org08' or proname like 'org08%';
select tgname,tgenabled,md5(pg_get_functiondef(tgfoid)) from pg_trigger where tgname like 'org08%' or tgname like 'org04_payout%';
select relrowsecurity,has_table_privilege('service_role',oid,'insert,update,delete,truncate') direct_write from pg_class where oid='public.payout_requests'::regclass;
select tablename from pg_publication_tables where pubname='supabase_realtime' and tablename='org08_signal';
select name,installed_version from pg_available_extensions where name='pg_cron';
rollback;
