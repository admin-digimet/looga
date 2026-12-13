-- Candidate; deploy only after tested client/server coordinated cutover.
BEGIN;
SET LOCAL lock_timeout='5s';
CREATE FUNCTION public.cv10_reject_after_end() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE event_end timestamptz; event_status text;
BEGIN
 IF TG_TABLE_NAME='tickets' AND TG_OP='UPDATE' THEN
   IF NEW.status<>'used' OR OLD.status='used' THEN RETURN NEW; END IF;
 ELSIF TG_TABLE_NAME='ticket_scans' THEN
   IF NEW.status<>'valid' THEN RETURN NEW; END IF;
 END IF;
 SELECT end_at,status INTO event_end,event_status FROM public.events WHERE id=NEW.event_id FOR SHARE;
 IF NOT FOUND OR event_status IN ('cancelled','draft','past') OR (event_end IS NOT NULL AND clock_timestamp()>=event_end) THEN
   RAISE EXCEPTION 'Event closed: new reservation or admission refused' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.cv10_reject_after_end() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER cv10_ticket_insert BEFORE INSERT ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.cv10_reject_after_end();
CREATE TRIGGER cv10_ticket_admission BEFORE UPDATE OF status ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.cv10_reject_after_end();
CREATE TRIGGER cv10_scan_admission BEFORE INSERT ON public.ticket_scans FOR EACH ROW EXECUTE FUNCTION public.cv10_reject_after_end();
COMMIT;
