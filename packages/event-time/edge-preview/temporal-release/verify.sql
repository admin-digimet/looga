DO $$ BEGIN
 IF (SELECT count(*) FROM auth.users)<>2 OR (SELECT count(*) FROM public.profiles)<>2 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>36 THEN RAISE EXCEPTION 'Baseline accounts or RLS changed'; END IF;
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'df07_%')<>1 THEN RAISE EXCEPTION 'Unexpected function change'; END IF;
END $$;
INSERT INTO public.events(id,organizer_id,title,category,start_at,end_at,location_name,status) SELECT '00000000-0000-4000-8000-000000000010',id,'DF07 synthetic','concerts','2026-12-13 22:00:00.123+00','2026-12-14 05:00:00+00','Test','published' FROM public.organizers LIMIT 1;
DO $$ DECLARE e public.events%ROWTYPE; refused boolean; BEGIN
 SELECT * INTO STRICT e FROM public.events WHERE id='00000000-0000-4000-8000-000000000010';
 IF e.event_date<>'2026-12-13'::date OR e.event_time<>'22:00:00.123'::time OR e.end_at<>'2026-12-14 05:00:00+00'::timestamptz THEN RAISE EXCEPTION 'Overnight synchronization failed'; END IF;
 UPDATE public.events SET event_date='2026-12-14',event_time='23:00:00.456',end_at='2026-12-15 05:00:00+00' WHERE id=e.id;
 IF (SELECT start_at FROM public.events WHERE id=e.id)<>'2026-12-14 23:00:00.456+00'::timestamptz THEN RAISE EXCEPTION 'Legacy sync failed'; END IF;
 refused:=false; BEGIN UPDATE public.events SET end_at=start_at WHERE id=e.id; EXCEPTION WHEN check_violation THEN refused:=true; END; IF NOT refused THEN RAISE EXCEPTION 'Invalid duration accepted'; END IF;
 refused:=false; BEGIN UPDATE public.events SET timezone='Invalid/Zone' WHERE id=e.id; EXCEPTION WHEN invalid_parameter_value THEN refused:=true; END; IF NOT refused THEN RAISE EXCEPTION 'Invalid zone accepted'; END IF;
END $$;
SELECT 'temporal rehearsal passed' AS result;
