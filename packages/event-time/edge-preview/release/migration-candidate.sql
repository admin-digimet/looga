-- CANDIDATE ONLY, not executed. Release requires separate verified coordinated authorization.
-- Existing 3 event columns and duration constraint must remain untouched.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='120s';
SET LOCAL search_path=public,extensions,pg_catalog;
DO $gate$ BEGIN
 IF current_setting('looga.df07_release_approved',true) IS DISTINCT FROM 'yes' THEN RAISE EXCEPTION 'DF07 release gates not approved'; END IF;
 IF EXISTS(SELECT 1 FROM public.events) OR EXISTS(SELECT 1 FROM public.tickets) OR EXISTS(SELECT 1 FROM public.payments) THEN RAISE EXCEPTION 'Business baseline changed'; END IF;
 IF (SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY tablename,policyname)::text) FROM pg_policies p WHERE schemaname='public') IS DISTINCT FROM '2040b8357853718473b11ccb2ac49aed' THEN RAISE EXCEPTION 'RLS baseline changed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.events'::regclass AND conname='events_valid_duration' AND convalidated AND pg_get_constraintdef(oid,true)='CHECK (end_at IS NULL OR start_at IS NOT NULL AND end_at > start_at)') THEN RAISE EXCEPTION 'Duration baseline changed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='create_free_ticket' AND md5(pg_get_functiondef(oid))='58873f247cc2f3b4a3159608f6042a21') THEN RAISE EXCEPTION 'Function baseline changed: create_free_ticket'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='expire_stale_pending_tickets' AND md5(pg_get_functiondef(oid))='803f0359a76d17a32241e5a14ed0f45e') THEN RAISE EXCEPTION 'Function baseline changed: expire_stale_pending_tickets'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='validate_ticket_scan' AND md5(pg_get_functiondef(oid))='87d0f5fef41ad33c5a5fd6d84dc07292') THEN RAISE EXCEPTION 'Function baseline changed: validate_ticket_scan'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname LIKE 'df07_%') THEN RAISE EXCEPTION 'DF07 functions already exist'; END IF;
END $gate$;
CREATE UNIQUE INDEX df07_payment_reference_uidx ON public.payments USING btree (genius_reference) WHERE (genius_reference IS NOT NULL);
CREATE UNIQUE INDEX df07_payment_ticket_uidx ON public.payments USING btree (ticket_id);
CREATE INDEX df07_pending_ticket_type_idx ON public.tickets USING btree (ticket_type_id) WHERE (status = 'pending'::text);
CREATE UNIQUE INDEX df07_ticket_reservation_uidx ON public.tickets USING btree (reservation_id) WHERE (reservation_id IS NOT NULL);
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

CREATE OR REPLACE FUNCTION public.create_free_ticket(p_event_id uuid, p_ticket_type_id uuid, p_quantity integer DEFAULT 1, OUT out_ticket_id uuid, OUT out_ticket_number text, OUT out_qr_code text)
 RETURNS record
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_price integer;
  v_stock integer;
  v_held bigint;
  v_event_status text;
  v_event_end timestamptz;
  v_ticket_number text;
  v_qr_code text;
  v_new_ticket_id uuid;
  v_attempt int := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then
    raise exception 'Invalid quantity' using errcode = '22023';
  end if;

  select status,end_at into v_event_status,v_event_end from public.events where id = p_event_id for share;
  if v_event_status is null then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  if v_event_status <> 'published' or (v_event_end is not null and clock_timestamp() >= v_event_end) then
    raise exception 'Event not available' using errcode = '22023';
  end if;

  select tt.price, tt.stock_remaining into v_price, v_stock
  from public.ticket_types tt
  where tt.id = p_ticket_type_id
    and tt.event_id = p_event_id
    and tt.is_active = true
  for update;

  if v_price is null then
    raise exception 'Ticket type not found' using errcode = 'P0002';
  end if;
  if v_price <> 0 then
    raise exception 'This ticket type is not free' using errcode = '22023';
  end if;
  select coalesce(sum(t.quantity),0) into v_held from public.tickets t where t.ticket_type_id=p_ticket_type_id and t.status='pending';
  if v_stock - v_held < p_quantity then
    raise exception 'Not enough stock' using errcode = '23514';
  end if;

  if v_event_end is not null and clock_timestamp() >= v_event_end then
    raise exception 'Event ended' using errcode = '22023';
  end if;

  update public.ticket_types
  set stock_remaining = stock_remaining - p_quantity
  where id = p_ticket_type_id;

  loop
    v_attempt := v_attempt + 1;
    v_ticket_number := 'LGO-' || to_char(now(), 'YYYY') || '-' ||
                       lpad((floor(random() * 100000))::int::text, 5, '0');
    exit when not exists (
      select 1 from public.tickets t where t.ticket_number = v_ticket_number
    );
    if v_attempt > 10 then
      raise exception 'Ticket number generation failed' using errcode = 'P0001';
    end if;
  end loop;

  v_qr_code := replace(gen_random_uuid()::text, '-', '') ||
               replace(gen_random_uuid()::text, '-', '');

  insert into public.tickets (
    user_id, event_id, ticket_type_id,
    ticket_number, qr_code,
    quantity, total_price,
    status, purchased_at
  )
  values (
    v_user_id, p_event_id, p_ticket_type_id,
    v_ticket_number, v_qr_code,
    p_quantity, 0,
    'valid', now()
  )
  returning id into v_new_ticket_id;

  out_ticket_id := v_new_ticket_id;
  out_ticket_number := v_ticket_number;
  out_qr_code := v_qr_code;
end;
$function$
;
REVOKE ALL ON FUNCTION public.create_free_ticket(uuid,uuid,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_free_ticket(uuid,uuid,integer) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.df07_can_scan_event(p_event_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
 SELECT auth.uid() IS NOT NULL AND EXISTS (
 SELECT 1 FROM public.events e JOIN public.organizers o ON o.id=e.organizer_id
 JOIN public.profiles p ON p.id=auth.uid() AND p.is_active
 WHERE e.id=p_event_id AND o.is_approved AND NOT o.is_suspended AND (
 (o.user_id=auth.uid() AND p.role='organizer') OR EXISTS (
 SELECT 1 FROM public.staff_accounts sa JOIN public.event_staff_assignments a ON a.staff_id=sa.id
 WHERE sa.user_id=auth.uid() AND sa.organizer_id=o.id AND sa.is_active AND a.event_id=e.id AND p.role='staff'
 )));
$function$
;
REVOKE ALL ON FUNCTION public.df07_can_scan_event(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_can_scan_event(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.validate_ticket_scan(p_qr_code text, p_event_id uuid, p_staff_id uuid, p_scanner_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE v_ticket public.tickets%ROWTYPE; v_first_scan public.ticket_scans%ROWTYPE;
BEGIN
 IF auth.uid() IS NULL OR p_staff_id IS DISTINCT FROM auth.uid() OR NOT public.df07_can_scan_event(p_event_id) THEN
 RAISE EXCEPTION 'Scan forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO v_ticket FROM public.tickets WHERE qr_code=p_qr_code AND event_id=p_event_id FOR UPDATE;
 IF NOT FOUND OR v_ticket.status NOT IN ('valid','used') THEN
 INSERT INTO public.ticket_scans(ticket_id,event_id,staff_id,scanner_name,status) VALUES(v_ticket.id,p_event_id,auth.uid(),p_scanner_name,'invalid');
 RETURN jsonb_build_object('status','invalid'); END IF;
 SELECT * INTO v_first_scan FROM public.ticket_scans WHERE ticket_id=v_ticket.id AND status='valid' ORDER BY scanned_at ASC LIMIT 1;
 IF FOUND OR v_ticket.status='used' THEN
 INSERT INTO public.ticket_scans(ticket_id,event_id,staff_id,scanner_name,status) VALUES(v_ticket.id,p_event_id,auth.uid(),p_scanner_name,'already_used');
 RETURN jsonb_build_object('status','already_used','ticket_id',v_ticket.id,'ticket_number',v_ticket.ticket_number,'first_scan_at',v_first_scan.scanned_at,'first_scanner',v_first_scan.scanner_name); END IF;
 UPDATE public.tickets SET status='used' WHERE id=v_ticket.id;
 INSERT INTO public.ticket_scans(ticket_id,event_id,staff_id,scanner_name,status) VALUES(v_ticket.id,p_event_id,auth.uid(),p_scanner_name,'valid');
 RETURN jsonb_build_object('status','valid','ticket_id',v_ticket.id,'ticket_number',v_ticket.ticket_number,'attendee_name',(SELECT name FROM public.profiles WHERE id=v_ticket.user_id),'ticket_type',(SELECT name FROM public.ticket_types WHERE id=v_ticket.ticket_type_id));
END; $function$
;
REVOKE ALL ON FUNCTION public.validate_ticket_scan(text,uuid,uuid,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.validate_ticket_scan(text,uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.df07_reserve_paid_ticket(p_user_id uuid, p_event_id uuid, p_ticket_type_id uuid, p_quantity integer, p_reservation_id uuid)
 RETURNS TABLE(ticket_id uuid, ticket_number text, base_amount integer, charged_amount integer)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE ev public.events%ROWTYPE; tt public.ticket_types%ROWTYPE; existing public.tickets%ROWTYPE; held bigint; base bigint; charged bigint;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_reservation_id IS NULL OR p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 10 THEN RAISE EXCEPTION 'Invalid reservation' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=p_user_id AND p.is_active) THEN RAISE EXCEPTION 'Inactive buyer' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT ev FROM public.events e WHERE e.id=p_event_id FOR SHARE;
 SELECT * INTO STRICT tt FROM public.ticket_types x WHERE x.id=p_ticket_type_id AND x.event_id=p_event_id FOR UPDATE;
 SELECT * INTO existing FROM public.tickets t WHERE t.reservation_id=p_reservation_id;
 IF FOUND THEN
   IF existing.user_id IS DISTINCT FROM p_user_id OR existing.event_id IS DISTINCT FROM p_event_id OR existing.ticket_type_id IS DISTINCT FROM p_ticket_type_id OR existing.quantity IS DISTINCT FROM p_quantity OR existing.status<>'pending' THEN RAISE EXCEPTION 'Reservation conflict' USING ERRCODE='22023'; END IF;
   RETURN QUERY SELECT existing.id,existing.ticket_number,existing.total_price,(existing.total_price+round(existing.total_price::numeric*0.02))::integer;
   RETURN;
 END IF;
 IF ev.status<>'published' OR (ev.end_at IS NOT NULL AND clock_timestamp()>=ev.end_at) OR NOT tt.is_active OR tt.price<=0 THEN RAISE EXCEPTION 'Ticket unavailable' USING ERRCODE='22023'; END IF;
 SELECT coalesce(sum(t.quantity),0) INTO held FROM public.tickets t WHERE t.ticket_type_id=tt.id AND t.status='pending';
 IF tt.stock_remaining-held<p_quantity THEN RAISE EXCEPTION 'Insufficient available stock' USING ERRCODE='23514'; END IF;
 base:=tt.price::bigint*p_quantity;
 charged:=base+round(base::numeric*0.02)::bigint;
 IF charged>2147483647 THEN RAISE EXCEPTION 'Amount overflow' USING ERRCODE='22023'; END IF;
 RETURN QUERY INSERT INTO public.tickets AS t(user_id,event_id,ticket_type_id,ticket_number,qr_code,quantity,total_price,status,reservation_id)
 VALUES(p_user_id,p_event_id,p_ticket_type_id,public.generate_ticket_number(),gen_random_uuid()::text||gen_random_uuid()::text,p_quantity,base::integer,'pending',p_reservation_id)
 RETURNING t.id,t.ticket_number,t.total_price,charged::integer;
END $function$
;
REVOKE ALL ON FUNCTION public.df07_reserve_paid_ticket(uuid,uuid,uuid,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_reserve_paid_ticket(uuid,uuid,uuid,integer,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.expire_stale_pending_tickets(p_minutes integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE n integer;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_minutes IS NULL OR p_minutes<1 THEN RAISE EXCEPTION 'Invalid expiry' USING ERRCODE='22023'; END IF;
 UPDATE public.tickets t SET status='cancelled' WHERE t.status='pending' AND t.reservation_id IS NULL AND t.payment_ref IS NULL AND t.created_at<now()-make_interval(mins=>p_minutes) AND NOT EXISTS(SELECT 1 FROM public.payments p WHERE p.ticket_id=t.id);
 GET DIAGNOSTICS n=ROW_COUNT;
 RETURN n;
END $function$
;
REVOKE ALL ON FUNCTION public.expire_stale_pending_tickets(integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.expire_stale_pending_tickets(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.df07_settle_payment(p_reference text, p_event text, p_amount integer, p_currency text, p_payload jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE pay public.payments%ROWTYPE; t public.tickets%ROWTYPE; tt public.ticket_types%ROWTYPE; n integer;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_reference IS NULL OR btrim(p_reference)='' OR p_event IS NULL OR p_event NOT IN ('payment.success','payment.failed') THEN RAISE EXCEPTION 'Invalid payment event' USING ERRCODE='22023'; END IF;
 SELECT * INTO STRICT pay FROM public.payments WHERE genius_reference=p_reference FOR UPDATE;
 IF p_amount IS DISTINCT FROM pay.amount OR p_currency IS DISTINCT FROM 'XOF' THEN RAISE EXCEPTION 'Payment amount or currency mismatch' USING ERRCODE='22023'; END IF;
 IF pay.status<>'pending' THEN
   IF (pay.status='success' AND p_event='payment.success') OR (pay.status='failed' AND p_event='payment.failed') THEN RETURN 'already_processed'; END IF;
   RAISE EXCEPTION 'Conflicting payment state' USING ERRCODE='22023';
 END IF;
 SELECT * INTO STRICT t FROM public.tickets WHERE id=pay.ticket_id FOR UPDATE;
 IF t.status<>'pending' OR t.user_id IS DISTINCT FROM pay.user_id OR t.payment_ref IS DISTINCT FROM p_reference OR t.total_price<=0 OR t.quantity<=0 THEN RAISE EXCEPTION 'Ticket/payment mismatch' USING ERRCODE='22023'; END IF;
 IF p_event='payment.success' THEN
   SELECT * INTO STRICT tt FROM public.ticket_types WHERE id=t.ticket_type_id AND event_id=t.event_id FOR UPDATE;
   IF tt.stock_remaining<t.quantity THEN RAISE EXCEPTION 'Stock conflict; manual reconciliation required' USING ERRCODE='22023'; END IF;
   UPDATE public.ticket_types SET stock_remaining=stock_remaining-t.quantity WHERE id=tt.id RETURNING stock_remaining INTO n;
   UPDATE public.payments SET status='success',confirmed_at=clock_timestamp(),raw_webhook=p_payload WHERE id=pay.id;
   UPDATE public.tickets SET status='valid',purchased_at=clock_timestamp() WHERE id=t.id;
   IF n=0 AND NOT EXISTS(SELECT 1 FROM public.ticket_types WHERE event_id=t.event_id AND is_active AND stock_remaining>0) THEN UPDATE public.events SET is_sold_out=true WHERE id=t.event_id; END IF;
   INSERT INTO public.notifications(user_id,type,title,body,data) VALUES(t.user_id,'ticket_purchase','Paiement confirmé','Ton billet est prêt.',jsonb_build_object('ticket_id',t.id,'event_id',t.event_id));
 ELSE
   UPDATE public.payments SET status='failed',raw_webhook=p_payload WHERE id=pay.id;
   UPDATE public.tickets SET status='cancelled' WHERE id=t.id;
   INSERT INTO public.notifications(user_id,type,title,body,data) VALUES(t.user_id,'ticket_purchase','Paiement échoué','Le paiement n’a pas abouti.',jsonb_build_object('event_id',t.event_id));
 END IF;
 RETURN 'processed';
END $function$
;
REVOKE ALL ON FUNCTION public.df07_settle_payment(text,text,integer,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_settle_payment(text,text,integer,text,jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.df07_begin_checkout(p_user_id uuid, p_event_id uuid, p_ticket_type_id uuid, p_quantity integer, p_reservation_id uuid)
 RETURNS TABLE(ticket_id uuid, ticket_number text, amount integer, action text, reference text, checkout_url text)
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE r record; p public.payments%ROWTYPE; inserted uuid;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO STRICT r FROM public.df07_reserve_paid_ticket(p_user_id,p_event_id,p_ticket_type_id,p_quantity,p_reservation_id);
 INSERT INTO public.payments AS pay(ticket_id,user_id,amount,payment_method,status,transaction_ref) VALUES(r.ticket_id,p_user_id,r.charged_amount,'checkout','pending',p_reservation_id::text) ON CONFLICT DO NOTHING RETURNING pay.id INTO inserted;
 SELECT * INTO STRICT p FROM public.payments pay WHERE pay.ticket_id=r.ticket_id FOR UPDATE;
 IF p.user_id IS DISTINCT FROM p_user_id OR p.amount IS DISTINCT FROM r.charged_amount OR p.status<>'pending' THEN RAISE EXCEPTION 'Payment conflict' USING ERRCODE='22023'; END IF;
 RETURN QUERY SELECT r.ticket_id,r.ticket_number,r.charged_amount,CASE WHEN inserted IS NOT NULL THEN 'create' WHEN p.genius_reference IS NOT NULL AND p.checkout_url IS NOT NULL THEN 'resume' ELSE 'reconcile' END,p.genius_reference,p.checkout_url;
END $function$
;
REVOKE ALL ON FUNCTION public.df07_begin_checkout(uuid,uuid,uuid,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_begin_checkout(uuid,uuid,uuid,integer,uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.df07_link_checkout(p_ticket_id uuid, p_reservation_id uuid, p_reference text, p_checkout_url text, p_amount integer)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE p public.payments%ROWTYPE; t public.tickets%ROWTYPE;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_reference IS NULL OR btrim(p_reference)='' OR p_checkout_url IS NULL OR p_checkout_url NOT LIKE 'https://%' THEN RAISE EXCEPTION 'Invalid checkout' USING ERRCODE='22023'; END IF;
 SELECT * INTO STRICT p FROM public.payments WHERE ticket_id=p_ticket_id FOR UPDATE;
 SELECT * INTO STRICT t FROM public.tickets WHERE id=p_ticket_id FOR UPDATE;
 IF p.status<>'pending' OR t.status<>'pending' OR t.reservation_id IS DISTINCT FROM p_reservation_id OR p.transaction_ref IS DISTINCT FROM p_reservation_id::text OR p.amount IS DISTINCT FROM p_amount OR (p.genius_reference IS NOT NULL AND p.genius_reference<>p_reference) OR (t.payment_ref IS NOT NULL AND t.payment_ref<>p_reference) THEN RAISE EXCEPTION 'Checkout conflict' USING ERRCODE='22023'; END IF;
 UPDATE public.payments SET genius_reference=p_reference,checkout_url=p_checkout_url WHERE id=p.id;
 UPDATE public.tickets SET payment_ref=p_reference WHERE id=t.id;
 RETURN 'linked';
END $function$
;
REVOKE ALL ON FUNCTION public.df07_link_checkout(uuid,uuid,text,text,integer) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_link_checkout(uuid,uuid,text,text,integer) TO service_role;

CREATE OR REPLACE FUNCTION public.df07_reconcile_signed_payment(p_reservation_id uuid, p_ticket_id uuid, p_user_id uuid, p_event_id uuid, p_reference text, p_event text, p_amount integer, p_currency text, p_payload jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE p public.payments%ROWTYPE; t public.tickets%ROWTYPE;
BEGIN
 IF current_user NOT IN ('postgres','service_role') THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
 IF p_reservation_id IS NULL OR p_ticket_id IS NULL OR p_user_id IS NULL OR p_event_id IS NULL OR p_reference IS NULL OR btrim(p_reference)='' OR p_amount IS NULL OR p_amount<=0 OR p_currency IS DISTINCT FROM 'XOF' OR p_event IS NULL OR p_event NOT IN ('payment.success','payment.failed') THEN RAISE EXCEPTION 'Invalid reconciliation' USING ERRCODE='22023'; END IF;
 SELECT * INTO STRICT p FROM public.payments WHERE ticket_id=p_ticket_id FOR UPDATE;
 SELECT * INTO STRICT t FROM public.tickets WHERE id=p_ticket_id FOR UPDATE;
 IF t.reservation_id IS DISTINCT FROM p_reservation_id OR p.transaction_ref IS DISTINCT FROM p_reservation_id::text OR t.user_id IS DISTINCT FROM p_user_id OR p.user_id IS DISTINCT FROM p_user_id OR t.event_id IS DISTINCT FROM p_event_id OR p.amount IS DISTINCT FROM p_amount OR (p.genius_reference IS NOT NULL AND p.genius_reference<>p_reference) OR (t.payment_ref IS NOT NULL AND t.payment_ref<>p_reference) THEN RAISE EXCEPTION 'Reconciliation mismatch' USING ERRCODE='22023'; END IF;
 IF p.genius_reference IS NULL THEN
   IF p.status<>'pending' OR t.status<>'pending' OR t.payment_ref IS NOT NULL THEN RAISE EXCEPTION 'Conflicting state' USING ERRCODE='22023'; END IF;
   UPDATE public.payments SET genius_reference=p_reference WHERE id=p.id;
   UPDATE public.tickets SET payment_ref=p_reference WHERE id=t.id;
 END IF;
 RETURN public.df07_settle_payment(p_reference,p_event,p_amount,p_currency,p_payload);
END $function$
;
REVOKE ALL ON FUNCTION public.df07_reconcile_signed_payment(uuid,uuid,uuid,uuid,text,text,integer,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.df07_reconcile_signed_payment(uuid,uuid,uuid,uuid,text,text,integer,text,jsonb) TO service_role;

CREATE TRIGGER df07_sync_event_times BEFORE INSERT OR UPDATE OF event_date,event_time,start_at,end_at,timezone ON public.events FOR EACH ROW EXECUTE FUNCTION public.df07_sync_event_times();
REVOKE INSERT,UPDATE,DELETE ON public.tickets,public.ticket_scans FROM PUBLIC,anon,authenticated;
REVOKE INSERT,UPDATE,DELETE ON public.event_staff_assignments FROM PUBLIC,anon,authenticated;
CREATE POLICY "df07_assignment_delete_owner" ON public."event_staff_assignments" AS RESTRICTIVE FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM (((events e
     JOIN organizers o ON ((o.id = e.organizer_id)))
     JOIN staff_accounts sa ON ((sa.organizer_id = o.id)))
     JOIN profiles p ON ((p.id = auth.uid())))
  WHERE ((e.id = event_staff_assignments.event_id) AND (sa.id = event_staff_assignments.staff_id) AND (o.user_id = auth.uid()) AND o.is_approved AND (NOT o.is_suspended) AND (p.role = 'organizer'::text) AND p.is_active AND (e.status <> ALL (ARRAY['past'::text, 'cancelled'::text]))))));
CREATE POLICY "df07_assignment_insert_owner" ON public."event_staff_assignments" AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((EXISTS ( SELECT 1
   FROM (((events e
     JOIN organizers o ON ((o.id = e.organizer_id)))
     JOIN staff_accounts sa ON ((sa.organizer_id = o.id)))
     JOIN profiles p ON ((p.id = auth.uid())))
  WHERE ((e.id = event_staff_assignments.event_id) AND (sa.id = event_staff_assignments.staff_id) AND (o.user_id = auth.uid()) AND o.is_approved AND (NOT o.is_suspended) AND (p.role = 'organizer'::text) AND p.is_active AND sa.is_active AND (e.status <> ALL (ARRAY['past'::text, 'cancelled'::text]))))));
CREATE POLICY "df07_scan_read_scope" ON public."ticket_scans" AS RESTRICTIVE FOR SELECT TO authenticated USING (df07_can_scan_event(event_id));
CREATE POLICY "df07_ticket_read_scope" ON public."tickets" AS RESTRICTIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR df07_can_scan_event(event_id)));
GRANT INSERT,DELETE ON public.event_staff_assignments TO authenticated;
-- Fail closed if the resulting catalog differs from the test reference.
DO $verify$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='create_free_ticket' AND md5(pg_get_functiondef(oid))='0b9562624caea4c9cca3b7c41949bf0f') THEN RAISE EXCEPTION 'Function verification failed: create_free_ticket'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_begin_checkout' AND md5(pg_get_functiondef(oid))='144b51e751382be45e9031df41271760') THEN RAISE EXCEPTION 'Function verification failed: df07_begin_checkout'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_can_scan_event' AND md5(pg_get_functiondef(oid))='de0a04f559914505b91917037d18861c') THEN RAISE EXCEPTION 'Function verification failed: df07_can_scan_event'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_link_checkout' AND md5(pg_get_functiondef(oid))='d9521041c29413ac030ab00e43bb9c1e') THEN RAISE EXCEPTION 'Function verification failed: df07_link_checkout'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_reconcile_signed_payment' AND md5(pg_get_functiondef(oid))='46da9230801295f8d78a7dbbf0100719') THEN RAISE EXCEPTION 'Function verification failed: df07_reconcile_signed_payment'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_reserve_paid_ticket' AND md5(pg_get_functiondef(oid))='78388184c00f37e1707e6dec53e6bf20') THEN RAISE EXCEPTION 'Function verification failed: df07_reserve_paid_ticket'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_settle_payment' AND md5(pg_get_functiondef(oid))='64d9e17e3c2e66b38b36969e466de234') THEN RAISE EXCEPTION 'Function verification failed: df07_settle_payment'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='df07_sync_event_times' AND md5(pg_get_functiondef(oid))='a5eef46712abb192e9557a4139d3cf8a') THEN RAISE EXCEPTION 'Function verification failed: df07_sync_event_times'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='expire_stale_pending_tickets' AND md5(pg_get_functiondef(oid))='b12a5013216205546858745daefc93be') THEN RAISE EXCEPTION 'Function verification failed: expire_stale_pending_tickets'; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname='validate_ticket_scan' AND md5(pg_get_functiondef(oid))='46f414522b9190131284b94603d5fa9e') THEN RAISE EXCEPTION 'Function verification failed: validate_ticket_scan'; END IF;
 IF (SELECT md5(jsonb_agg(to_jsonb(p) ORDER BY tablename,policyname)::text) FROM pg_policies p WHERE schemaname='public') IS DISTINCT FROM '34bbd21e1aee4bff448a1c9baf1a659f' THEN RAISE EXCEPTION 'RLS verification failed'; END IF;
END $verify$;
COMMIT;
