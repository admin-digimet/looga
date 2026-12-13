BEGIN;
-- Synthetic accounts and organizer are supplied by rehearsal-baseline.sql.
INSERT INTO public.events(id,organizer_id,title,category,event_date,event_time,start_at,end_at,location_name,status)
SELECT '00000000-0000-4000-8000-000000000040',id,'CV10 synthetic','concerts',current_date,'00:00',now()-interval '2 hours',now()+interval '1 hour','Test','published' FROM public.organizers LIMIT 1;
INSERT INTO public.ticket_types(id,event_id,name,price,stock_total,stock_remaining,is_active) VALUES('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000040','Free',0,10,10,true);
INSERT INTO public.tickets(id,user_id,event_id,ticket_type_id,ticket_number,qr_code,quantity,total_price,status) VALUES
('00000000-0000-4000-8000-000000000042','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000041','CV10-1','CV10-1',1,0,'valid'),
('00000000-0000-4000-8000-000000000043','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000041','CV10-2','CV10-2',1,1000,'pending');
UPDATE public.events SET end_at=clock_timestamp() WHERE id='00000000-0000-4000-8000-000000000040';
DO $$ DECLARE refused boolean; BEGIN
 refused:=false;BEGIN INSERT INTO public.tickets(user_id,event_id,ticket_type_id,ticket_number,qr_code,quantity,total_price,status) VALUES('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000041','CV10-3','CV10-3',1,0,'valid'); EXCEPTION WHEN check_violation THEN refused:=true;END;IF NOT refused THEN RAISE EXCEPTION 'Late ticket accepted';END IF;
 refused:=false;BEGIN UPDATE public.tickets SET status='used' WHERE id='00000000-0000-4000-8000-000000000042'; EXCEPTION WHEN check_violation THEN refused:=true;END;IF NOT refused THEN RAISE EXCEPTION 'Late admission accepted';END IF;
 refused:=false;BEGIN INSERT INTO public.ticket_scans(event_id,ticket_id,status) VALUES('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000042','valid'); EXCEPTION WHEN check_violation THEN refused:=true;END;IF NOT refused THEN RAISE EXCEPTION 'Late scan accepted';END IF;
 UPDATE public.tickets SET status='valid' WHERE id='00000000-0000-4000-8000-000000000043';
 IF (SELECT count(*) FROM public.tickets WHERE event_id='00000000-0000-4000-8000-000000000040')<>2 THEN RAISE EXCEPTION 'History lost';END IF;
 IF has_function_privilege('anon','public.cv10_reject_after_end()','EXECUTE') OR has_function_privilege('authenticated','public.cv10_reject_after_end()','EXECUTE') THEN RAISE EXCEPTION 'Direct execution allowed';END IF;
END $$;
ROLLBACK;
