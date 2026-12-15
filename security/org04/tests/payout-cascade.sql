-- LOCAL ONLY. Run in an empty disposable PostgreSQL database.
begin;create table orgs(id int primary key);create table public.payout_requests(amount int,reviewer int references orgs(id) on delete set null,owner int references orgs(id) on delete cascade);insert into orgs values(1),(2);insert into public.payout_requests values(1,1,1);
create function public.payout_closed() returns trigger language plpgsql set search_path=pg_catalog as $$
begin raise exception 'payouts suspended' using errcode='42501';end $$;
create trigger org04_payout_stop before insert or update or delete or truncate on public.payout_requests for each statement execute function public.payout_closed();
-- Test only, after 20261215085953. Empty FK cascades must not block organizer cleanup.
set local lock_timeout='3s';
lock table public.payout_requests in access exclusive mode;
create trigger org04_payout_delete before delete on public.payout_requests for each row execute function public.payout_closed();
create or replace trigger org04_payout_stop before insert or update or truncate on public.payout_requests for each statement execute function public.payout_closed();
do $$begin
 if (select count(*) from pg_trigger where tgrelid='public.payout_requests'::regclass and tgenabled='O'
 and tgfoid='public.payout_closed()'::regprocedure and ((tgname='org04_payout_delete' and tgtype=11) or (tgname='org04_payout_stop' and tgtype=54)))<>2 then raise exception 'Payout freeze';end if;
end $$;
-- Test only, after 20261215093501. Empty FK cascades must not block organizer cleanup.
set local lock_timeout='3s';
lock table public.payout_requests in access exclusive mode;
create trigger org04_payout_update before update on public.payout_requests for each row execute function public.payout_closed();
create or replace trigger org04_payout_stop before insert or truncate on public.payout_requests for each statement execute function public.payout_closed();
do $$begin
 if (select count(*) from pg_trigger where tgrelid='public.payout_requests'::regclass and tgenabled='O'
 and tgfoid='public.payout_closed()'::regprocedure and ((tgname='org04_payout_update' and tgtype=19) or (tgname='org04_payout_stop' and tgtype=38)))<>2 then raise exception 'Payout freeze';end if;
end $$;
delete from orgs where id=2;
do $$begin
begin delete from orgs where id=1;raise exception 'cascade';exception when insufficient_privilege then null;end;
begin delete from payout_requests;raise exception 'direct';exception when insufficient_privilege then null;end;
begin update payout_requests set amount=2;raise exception 'update';exception when insufficient_privilege then null;end;
begin truncate payout_requests;raise exception 'truncate';exception when insufficient_privilege then null;end;
begin insert into payout_requests values(1,1,1);raise exception 'insert';exception when insufficient_privilege then null;end;
if (select count(*) from orgs)<>1 or (select count(*) from payout_requests)<>1 then raise exception 'data';end if;end $$;
rollback;
