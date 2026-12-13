DO $$ BEGIN
 IF (SELECT count(*) FROM public.df07_rehearsal_log)<>2 OR NOT EXISTS(SELECT 1 FROM public.df07_rehearsal_log a CROSS JOIN public.df07_rehearsal_log b WHERE a.actor='A' AND b.actor='B' AND a.backend<>b.backend AND a.outcome='create' AND b.outcome='stock_refused' AND b.started<a.finished AND b.finished>=a.finished) THEN RAISE EXCEPTION 'True overlap / refusal not proven'; END IF;
 IF (SELECT count(*) FROM public.tickets WHERE status='pending')<>1 OR (SELECT count(*) FROM public.payments WHERE status='pending')<>1 OR (SELECT stock_remaining FROM public.ticket_types WHERE id='00000000-0000-4000-8000-000000000011')<>1 THEN RAISE EXCEPTION 'Stock consistency failed'; END IF;
END $$;
SELECT actor,backend,started,finished,outcome FROM public.df07_rehearsal_log ORDER BY actor;
