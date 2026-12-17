create extension if not exists pg_cron;
select cron.schedule('org08-due','* * * * *','select org08.tick()');

-- Capability probe. An incomplete installation must not look like an empty inbox.
create function public.org08_ready() returns boolean language plpgsql security definer set search_path='' as $$
begin
 perform org04.session_id(false);
 return (select count(*)=9 from pg_trigger where tgname in ('org08_sales','org08_payment','org08_event','org08_invite','org08_verification','org08_links','org08_agent','org08_anomaly','org08_identity') and tgenabled='O')
 and to_regprocedure('org08.tick()') is not null and to_regprocedure('public.org08_campaign(text,jsonb)') is not null
 and exists(select from cron.job where jobname='org08-due' and active);
end$$;
revoke all on function public.org08_ready() from public,anon,service_role;
grant execute on function public.org08_ready() to authenticated;
