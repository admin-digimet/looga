-- CV10 phase 2: only after Scan clients handle rejected writes.
BEGIN;
SET LOCAL lock_timeout='5s';
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='cv10_ticket_insert' AND tgenabled='O' AND tgrelid='public.tickets'::regclass) THEN RAISE EXCEPTION 'CV10 phase 1 required'; END IF; END $$;
CREATE TRIGGER cv10_ticket_admission BEFORE UPDATE OF status ON public.tickets FOR EACH ROW EXECUTE FUNCTION public.cv10_reject_after_end();
CREATE TRIGGER cv10_scan_admission BEFORE INSERT ON public.ticket_scans FOR EACH ROW EXECUTE FUNCTION public.cv10_reject_after_end();
COMMIT;
