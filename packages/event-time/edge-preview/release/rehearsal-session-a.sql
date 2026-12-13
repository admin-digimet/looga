BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.df07_rehearsal_log(actor,backend,started,outcome)
SELECT 'A',pg_backend_pid(),clock_timestamp(),action FROM public.df07_begin_checkout('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000011',1,'00000000-0000-4000-8000-000000000021');
SELECT pg_advisory_xact_lock(70701);
SELECT pg_sleep(8);
UPDATE public.df07_rehearsal_log SET finished=clock_timestamp() WHERE actor='A';
COMMIT;
