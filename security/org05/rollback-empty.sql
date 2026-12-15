-- Single transaction, only before use.
set local lock_timeout='3s';
lock table org05.invitations,org05.audit,org05.attempts in access exclusive mode;
do $$begin if exists(select from org05.invitations) or exists(select from org05.audit) or exists(select from org05.attempts) then raise exception 'Preserve operational history';end if;end $$;
drop function public.org05_issue(text,text,text,uuid,uuid,integer),public.org05_cancel(uuid,integer),public.org05_session(),public.org05_delivery(text,text),public.org05_accept(text,uuid,uuid);
alter function org05.org05_issue(text,text,text,uuid,uuid) set schema public;
alter function org05.org05_cancel(uuid,integer) set schema public;
grant execute on function public.org05_issue(text,text,text,uuid,uuid),public.org05_cancel(uuid,integer) to authenticated;
create or replace function org05.safe_row(i org05.invitations) returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('id',i.id,'name',i.name,'email',i.email,'status',case when i.status='pending' and i.expires_at<=statement_timestamp() then 'expired' else i.status end,'delivery',i.delivery,'created_at',i.created_at,'expires_at',i.expires_at,'version',i.version,'accepted_at',i.accepted_at)
$$;
