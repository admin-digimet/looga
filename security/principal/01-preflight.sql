-- Principal only. Requires one transaction for the entire bundle.
set local lock_timeout='3s';
set local statement_timeout='25s';
set local search_path=pg_catalog,public,extensions;
lock table public.events,public.ticket_types,public.tickets,public.payments,public.ticket_scans,
 public.payout_requests,public.organizers,public.staff_accounts,public.event_staff_assignments,
 public.profiles,public.notifications in share row exclusive mode;
do $pre$
begin
 if current_user<>'postgres' or
 (select array_agg(version::text order by version) from supabase_migrations.schema_migrations) is distinct from
 array['20261213153853','20261213154037','20261213154157','20261213154304','20261213174609','20261213183744','20261213211653','20261213212805','20261213220302','20261213220621']
 or (select array_agg(md5(pg_get_functiondef(oid)) order by md5(pg_get_functiondef(oid))) from pg_proc where pronamespace='public'::regnamespace and prokind='f')
 is distinct from array['2b7c759b0900bc83a0535ef90ab0e52c','352d5b8e1920d4d64700cd8252c268a1','45f9aa69853f080974755dfcf94817a4','580f7a66c9d2c8ebea1d9c217161b105','58873f247cc2f3b4a3159608f6042a21','607f5d4add7a630b4641f71ba29bc776','72807c714949455acbaad0fb653a9df5','803f0359a76d17a32241e5a14ed0f45e','86ce070960c596473ed7471153135077','87d0f5fef41ad33c5a5fd6d84dc07292','914509d020712d0c31f308be3acaa811','a5eef46712abb192e9557a4139d3cf8a','b09eab11cf3b2b91c2048fd1490e7b4d','d021c13c9a4d1850e67abf2ffc01fda0','f6da0e4442f65cbc18639f6c3ba70d71']
 or exists(select from public.event_staff_assignments)
 or not exists(select from cron.job where active and username='postgres' and schedule='*/10 * * * *' and trim(command)='select public.expire_stale_pending_tickets(30);')
 then raise exception 'Principal baseline changed';end if;
end $pre$;
