-- DF07 temporal only. Does not modify payment, tickets, scan permissions or accounts.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL search_path=public,extensions,pg_catalog;
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.events'::regclass AND conname='events_valid_duration' AND convalidated) THEN RAISE EXCEPTION 'Duration constraint missing'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_sync_event_times') THEN RAISE EXCEPTION 'Temporal synchronization already installed'; END IF;
 IF EXISTS(SELECT 1 FROM public.events WHERE start_at IS NOT NULL AND (event_date IS DISTINCT FROM (start_at AT TIME ZONE timezone)::date OR event_time IS DISTINCT FROM (start_at AT TIME ZONE timezone)::time)) THEN RAISE EXCEPTION 'Existing dates inconsistent'; END IF;
END $$;
CREATE OR REPLACE FUNCTION public.df07_sync_event_times()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE legacy_changed boolean; canonical_changed boolean; derived timestamp;
BEGIN
 IF NEW.timezone IS NULL OR NOT EXISTS (SELECT 1 FROM pg_catalog.pg_timezone_names z WHERE z.name=NEW.timezone) THEN
   RAISE EXCEPTION 'Invalid event timezone' USING ERRCODE='22023';
 END IF;
 IF TG_OP='INSERT' THEN
   legacy_changed := NEW.event_date IS NOT NULL OR NEW.event_time IS NOT NULL;
   canonical_changed := NEW.start_at IS NOT NULL;
 ELSE
   legacy_changed := NEW.event_date IS DISTINCT FROM OLD.event_date OR NEW.event_time IS DISTINCT FROM OLD.event_time;
   canonical_changed := NEW.start_at IS DISTINCT FROM OLD.start_at;
 END IF;
 IF canonical_changed AND NEW.start_at IS NULL THEN
   RAISE EXCEPTION 'Event start cannot be cleared' USING ERRCODE='22023';
 END IF;
 IF canonical_changed THEN
   derived := NEW.start_at AT TIME ZONE NEW.timezone;
   IF legacy_changed AND ((NEW.event_date IS NOT NULL AND NEW.event_date <> derived::date) OR (NEW.event_time IS NOT NULL AND NEW.event_time <> derived::time)) THEN
     RAISE EXCEPTION 'Inconsistent event start' USING ERRCODE='22023';
   END IF;
 ELSIF legacy_changed OR NEW.start_at IS NULL THEN
   IF NEW.event_date IS NULL OR NEW.event_time IS NULL THEN
     RAISE EXCEPTION 'Event start required' USING ERRCODE='22023';
   END IF;
   NEW.start_at := (NEW.event_date + NEW.event_time) AT TIME ZONE NEW.timezone;
   IF NEW.start_at AT TIME ZONE NEW.timezone IS DISTINCT FROM NEW.event_date + NEW.event_time THEN
     RAISE EXCEPTION 'Invalid local event start' USING ERRCODE='22023';
   END IF;
 END IF;
 derived := NEW.start_at AT TIME ZONE NEW.timezone;
 NEW.event_date := derived::date;
 NEW.event_time := derived::time;
 RETURN NEW;
END;
$function$
;
REVOKE ALL ON FUNCTION public.df07_sync_event_times() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER df07_sync_event_times BEFORE INSERT OR UPDATE OF event_date,event_time,start_at,end_at,timezone ON public.events FOR EACH ROW EXECUTE FUNCTION public.df07_sync_event_times();
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_sync_event_times' AND md5(pg_get_functiondef(oid))='a5eef46712abb192e9557a4139d3cf8a') THEN RAISE EXCEPTION 'Function fingerprint mismatch'; END IF; END $$;
COMMIT;
