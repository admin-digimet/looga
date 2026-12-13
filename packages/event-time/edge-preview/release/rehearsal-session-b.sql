BEGIN;
SET LOCAL ROLE service_role;
DO $$ DECLARE started_at timestamptz:=clock_timestamp(); result text; BEGIN
 BEGIN
  SELECT action INTO result FROM public.df07_begin_checkout('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000010','00000000-0000-4000-8000-000000000011',1,'00000000-0000-4000-8000-000000000022');
 EXCEPTION WHEN check_violation THEN result:='stock_refused'; END;
 INSERT INTO public.df07_rehearsal_log(actor,backend,started,finished,outcome) VALUES('B',pg_backend_pid(),started_at,clock_timestamp(),result);
END $$;
COMMIT;
