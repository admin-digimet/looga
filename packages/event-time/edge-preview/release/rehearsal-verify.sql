SET search_path=public,extensions,pg_catalog;
DO $$ BEGIN
 IF (SELECT count(*) FROM auth.users)<>2 OR (SELECT count(*) FROM public.profiles)<>2 OR (SELECT count(*) FROM public.organizers)<>1 THEN RAISE EXCEPTION 'Account preservation failed'; END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>40 THEN RAISE EXCEPTION 'RLS count'; END IF;
 IF (SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname LIKE 'df07_%')<>4 THEN RAISE EXCEPTION 'Index count'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.events'::regclass AND tgname='df07_sync_event_times') THEN RAISE EXCEPTION 'Trigger missing'; END IF;
 IF has_table_privilege('authenticated','public.tickets','UPDATE') OR has_table_privilege('anon','public.tickets','INSERT') OR has_table_privilege('authenticated','public.ticket_scans','INSERT') OR has_function_privilege('authenticated','public.df07_begin_checkout(uuid,uuid,uuid,integer,uuid)','EXECUTE') OR has_function_privilege('anon','public.create_free_ticket(uuid,uuid,integer)','EXECUTE') THEN RAISE EXCEPTION 'Write or RPC privileges too broad'; END IF;
 IF NOT has_function_privilege('authenticated','public.validate_ticket_scan(text,uuid,uuid,text)','EXECUTE') OR NOT has_function_privilege('service_role','public.df07_begin_checkout(uuid,uuid,uuid,integer,uuid)','EXECUTE') THEN RAISE EXCEPTION 'Required RPC privileges missing'; END IF;
 IF EXISTS(SELECT 1 FROM public.events) OR EXISTS(SELECT 1 FROM public.tickets) OR EXISTS(SELECT 1 FROM public.payments) THEN RAISE EXCEPTION 'Unexpected business data'; END IF;
END $$;
INSERT INTO public.events(id,organizer_id,title,category,start_at,end_at,location_name,status) SELECT '00000000-0000-4000-8000-000000000010',id,'DF07 synthetic', 'concerts',now()-interval '1 hour',now()+interval '1 hour','Test','published' FROM public.organizers WHERE user_id='00000000-0000-4000-8000-000000000001';
INSERT INTO public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,is_active) VALUES('00000000-0000-4000-8000-000000000011','00000000-0000-4000-8000-000000000010','Last place',1000,1,1,true);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.events WHERE id='00000000-0000-4000-8000-000000000010' AND event_date=(start_at AT TIME ZONE timezone)::date AND event_time=(start_at AT TIME ZONE timezone)::time) THEN RAISE EXCEPTION 'Time sync'; END IF;
END $$;
CREATE TABLE public.df07_rehearsal_log(actor text PRIMARY KEY,backend integer,started timestamptz,finished timestamptz,outcome text);
GRANT SELECT,INSERT,UPDATE ON public.df07_rehearsal_log TO service_role;
