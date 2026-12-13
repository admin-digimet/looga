-- Reference only. Do not execute as automatic rollback: prior definitions have known security flaws.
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
  v_event_status text;
  v_ticket_number text;
  v_qr_code text;
  v_new_ticket_id uuid;
  v_attempt int := 0;
begin
  if v_user_id is null then
    raise exception 'Unauthorized' using errcode = '42501';
  end if;

  if p_quantity < 1 or p_quantity > 10 then
    raise exception 'Invalid quantity' using errcode = '22023';
  end if;

  select status into v_event_status from public.events where id = p_event_id;
  if v_event_status is null then
    raise exception 'Event not found' using errcode = 'P0002';
  end if;
  if v_event_status <> 'published' then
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
  if v_stock < p_quantity then
    raise exception 'Not enough stock' using errcode = '23514';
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
CREATE OR REPLACE FUNCTION public.expire_stale_pending_tickets(p_minutes integer DEFAULT 30)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_count integer;
begin
  with expired as (
    update public.tickets
       set status = 'cancelled'
     where status = 'pending'
       and created_at < now() - make_interval(mins => p_minutes)
    returning id
  )
  select count(*) into v_count from expired;

  return v_count;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.validate_ticket_scan(p_qr_code text, p_event_id uuid, p_staff_id uuid, p_scanner_name text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_ticket      public.tickets%ROWTYPE;
  v_first_scan  public.ticket_scans%ROWTYPE;
BEGIN
  -- Cherche le billet par QR code ET event
  SELECT * INTO v_ticket
  FROM public.tickets
  WHERE qr_code = p_qr_code 
    AND event_id = p_event_id
    AND status != 'cancelled';

  -- QR code invalide ou ne correspond pas à cet événement
  IF NOT FOUND THEN
    INSERT INTO public.ticket_scans 
      (ticket_id, event_id, staff_id, scanner_name, status)
    VALUES 
      (NULL, p_event_id, p_staff_id, p_scanner_name, 'invalid');

    RETURN jsonb_build_object('status', 'invalid');
  END IF;

  -- Vérifie si ce billet a déjà été scanné avec succès
  SELECT * INTO v_first_scan
  FROM public.ticket_scans
  WHERE ticket_id = v_ticket.id 
    AND status = 'valid'
  ORDER BY scanned_at ASC
  LIMIT 1;

  IF FOUND THEN
    -- Billet déjà utilisé : on log quand même la tentative
    INSERT INTO public.ticket_scans 
      (ticket_id, event_id, staff_id, scanner_name, status)
    VALUES 
      (v_ticket.id, p_event_id, p_staff_id, p_scanner_name, 'already_used');

    RETURN jsonb_build_object(
      'status',            'already_used',
      'ticket_id',         v_ticket.id,
      'ticket_number',     v_ticket.ticket_number,
      'first_scan_at',     v_first_scan.scanned_at,
      'first_scanner',     v_first_scan.scanner_name
    );
  END IF;

  -- Billet valide : on le marque "used" et on log le scan
  UPDATE public.tickets 
  SET status = 'used' 
  WHERE id = v_ticket.id;

  INSERT INTO public.ticket_scans 
    (ticket_id, event_id, staff_id, scanner_name, status)
  VALUES 
    (v_ticket.id, p_event_id, p_staff_id, p_scanner_name, 'valid');

  RETURN jsonb_build_object(
    'status',        'valid',
    'ticket_id',     v_ticket.id,
    'ticket_number', v_ticket.ticket_number,
    'attendee_name', (
      SELECT name FROM public.profiles WHERE id = v_ticket.user_id
    ),
    'ticket_type',   (
      SELECT name FROM public.ticket_types WHERE id = v_ticket.ticket_type_id
    )
  );
END;
$function$
;
