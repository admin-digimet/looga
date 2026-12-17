-- public.fn_log_organizer_register resolves journal using the caller's path.
do $$begin
 if has_schema_privilege('anon','public','create') or has_schema_privilege('authenticated','public','create') or to_regclass('public.journal') is null then raise exception 'unsafe public schema';end if;
end$$;
alter function auth01.finish() set search_path=pg_catalog,public,pg_temp;
