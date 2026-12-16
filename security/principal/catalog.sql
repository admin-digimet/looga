-- Read-only. Compare definition fingerprints, not the number of entries.
with c as (select oid,relname,relacl,relrowsecurity,relforcerowsecurity,relnamespace::regnamespace::text||'.'||relname n from pg_class where relnamespace in ('public'::regnamespace,'org04'::regnamespace,'org05'::regnamespace,'org06'::regnamespace) and relkind='r'),p as (select * from pg_proc where pronamespace in ('public'::regnamespace,'org04'::regnamespace,'org05'::regnamespace,'org06'::regnamespace) and prokind='f'), inv(k,v) as (
select 'table.'||n,concat(relrowsecurity,relforcerowsecurity) from c
union all select 'column.'||n||'.'||attname,concat(format_type(atttypid,atttypmod),attnotnull,pg_get_expr(adbin,adrelid),array(select unnest(attacl)::text order by 1)) from c join pg_attribute a on c.oid=attrelid left join pg_attrdef d on d.adrelid=c.oid and adnum=attnum where attnum>0 and not attisdropped
union all select 'key.'||n||'.'||conname,pg_get_constraintdef(x.oid) from pg_constraint x join c on c.oid=conrelid
union all select 'index.'||indexname,indexdef from pg_indexes where schemaname in ('public','org04','org05','org06')
union all select 'trigger.'||n||'.'||tgname,tgenabled::text||pg_get_triggerdef(t.oid) from pg_trigger t join c on c.oid=tgrelid where not tgisinternal
union all select 'policy.'||tablename||'.'||policyname,concat(roles,cmd,permissive,qual,with_check) from pg_policies where schemaname in ('public','org04','org05','org06')
union all select 'function.'||oid::regprocedure,pg_get_functiondef(oid) from p
union all select 'acl.'||oid::regprocedure,concat(pg_get_userbyid(proowner),array(select unnest(proacl)::text order by 1)) from p
union all select 'grant.'||n,array(select unnest(relacl)::text order by 1)::text from c
union all select 'role.'||rolname,concat(rolinherit,rolcanlogin,rolbypassrls,rolsuper,array(select pg_get_userbyid(roleid)||set_option||inherit_option||admin_option from pg_auth_members where member=r.oid order by 1)) from pg_roles r where rolname ~ '^(org04|looga|postgres$|authenticated$|anon$|service_role$|authenticator$)'
union all select 'extension.'||extname,extversion from pg_extension
union all select 'dep.'||n,string_agg(distinct pg_describe_object(refclassid,refobjid,refobjsubid),',' order by pg_describe_object(refclassid,refobjid,refobjsubid)) from pg_depend join c on objid=c.oid where classid='pg_class'::regclass group by n
) select jsonb_object_agg(k,md5(v)) data from inv;
