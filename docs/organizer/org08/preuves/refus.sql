begin read only;
set local role authenticated;
do $$begin
begin perform public.org08_ready();raise exception 'probe';exception when insufficient_privilege then null;end;
begin perform public.org08_inbox();raise exception 'inbox';exception when insufficient_privilege then null;end;
begin perform public.org08_campaign();raise exception 'campaign';exception when insufficient_privilege then null;end;
begin perform 1 from org08.recipients limit 0;raise exception 'table';exception when insufficient_privilege then null;end;
end$$;
set local role anon;
do $$begin
begin perform public.org08_inbox();raise exception 'anon';exception when insufficient_privilege then null;end;
end$$;
select true passed;rollback;
