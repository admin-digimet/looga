-- Test only, after 20261215093501. Empty FK cascades must not block organizer cleanup.
set local lock_timeout='3s';
lock table public.payout_requests in access exclusive mode;
create trigger org04_payout_update before update on public.payout_requests for each row execute function public.payout_closed();
create or replace trigger org04_payout_stop before insert or truncate on public.payout_requests for each statement execute function public.payout_closed();
do $$begin
 if (select count(*) from pg_trigger where tgrelid='public.payout_requests'::regclass and tgenabled='O'
 and tgfoid='public.payout_closed()'::regprocedure and ((tgname='org04_payout_update' and tgtype=19) or (tgname='org04_payout_stop' and tgtype=38)))<>2 then raise exception 'Payout freeze';end if;
end $$;
