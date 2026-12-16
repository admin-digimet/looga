-- Métadonnées exclusivement. Contrôle sur Supabase Test.
begin read only;
select t.tgname,t.tgenabled,t.tgtype,pg_get_triggerdef(t.oid)
from pg_trigger t where tgrelid='public.payout_requests'::regclass
and tgfoid='public.payout_closed()'::regprocedure;
select pg_get_functiondef('public.payout_closed()'::regprocedure);
select relrowsecurity,has_table_privilege('service_role',oid,'INSERT,UPDATE,DELETE,TRUNCATE') service_write,
has_table_privilege('authenticated',oid,'INSERT,UPDATE,DELETE,TRUNCATE') authenticated_write
from pg_class where oid='public.payout_requests'::regclass;
select table_name,column_name from information_schema.columns where table_schema='public' and
(table_name in ('payments','tickets','payout_requests') or column_name~'commission|refund|fee');
rollback;
