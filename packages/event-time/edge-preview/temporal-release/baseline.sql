-- Isolated PostgreSQL rehearsal only. Synthetic Auth shim, no Supabase data or secrets.
CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA extensions; CREATE SCHEMA auth;
CREATE EXTENSION "uuid-ossp" WITH SCHEMA extensions; CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
SET search_path=public,extensions,pg_catalog;
ALTER DATABASE postgres SET search_path=public,extensions,pg_catalog;
GRANT USAGE ON SCHEMA public,extensions,auth TO anon,authenticated,service_role;
CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,raw_user_meta_data jsonb DEFAULT '{}'::jsonb,raw_app_meta_data jsonb DEFAULT '{}'::jsonb,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now());
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub'))::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('request.jwt.claim.role',true),''),(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role')) $$;
CREATE SEQUENCE public.ticket_number_seq AS bigint;
CREATE TABLE public."admin_actions"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "admin_id" uuid NOT NULL,
 "action" text NOT NULL,
 "target_type" text NOT NULL,
 "target_id" uuid NOT NULL,
 "note" text,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."event_staff_assignments"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "event_id" uuid NOT NULL,
 "staff_id" uuid NOT NULL,
 "assigned_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."events"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "organizer_id" uuid NOT NULL,
 "title" text NOT NULL,
 "description" text,
 "category" text NOT NULL,
 "event_date" date NOT NULL,
 "event_time" time without time zone NOT NULL,
 "location_name" text NOT NULL,
 "location_address" text,
 "latitude" numeric(10,8),
 "longitude" numeric(11,8),
 "image_url" text,
 "status" text DEFAULT 'draft'::text NOT NULL,
 "is_sold_out" boolean DEFAULT false NOT NULL,
 "min_price" integer DEFAULT 0 NOT NULL,
 "views_count" integer DEFAULT 0 NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
 "location_url" text,
 "end_at" timestamp with time zone,
 "start_at" timestamp with time zone,
 "timezone" text DEFAULT 'Africa/Abidjan'::text NOT NULL
);
CREATE TABLE public."favorites"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "user_id" uuid NOT NULL,
 "event_id" uuid NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."journal"(
 "id" uuid DEFAULT gen_random_uuid() NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "actor_type" text NOT NULL,
 "actor_id" uuid,
 "actor_name" text,
 "actor_email" text,
 "action" text NOT NULL,
 "target_type" text,
 "target_id" text,
 "target_label" text,
 "status" text DEFAULT 'success'::text NOT NULL,
 "metadata" jsonb DEFAULT '{}'::jsonb,
 "ip_address" text
);
CREATE TABLE public."notifications"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "user_id" uuid NOT NULL,
 "type" text NOT NULL,
 "title" text NOT NULL,
 "body" text NOT NULL,
 "data" jsonb,
 "is_read" boolean DEFAULT false NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."organizers"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "user_id" uuid NOT NULL,
 "name" text NOT NULL,
 "description" text,
 "logo_url" text,
 "website" text,
 "is_approved" boolean DEFAULT false NOT NULL,
 "is_suspended" boolean DEFAULT false NOT NULL,
 "approved_at" timestamp with time zone,
 "approved_by" uuid,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."page_contents"(
 "key" text NOT NULL,
 "title" text NOT NULL,
 "intro" text,
 "sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_by" uuid
);
CREATE TABLE public."payments"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "ticket_id" uuid NOT NULL,
 "user_id" uuid NOT NULL,
 "amount" integer NOT NULL,
 "payment_method" text NOT NULL,
 "transaction_ref" text,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "phone_number" text,
 "confirmed_at" timestamp with time zone,
 "raw_webhook" jsonb,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "checkout_url" text,
 "genius_reference" text
);
CREATE TABLE public."payout_requests"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "organizer_id" uuid NOT NULL,
 "amount" integer NOT NULL,
 "method" text NOT NULL,
 "phone_number" text,
 "bank_details" jsonb,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "admin_note" text,
 "reviewed_by" uuid,
 "reviewed_at" timestamp with time zone,
 "paid_at" timestamp with time zone,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."profiles"(
 "id" uuid NOT NULL,
 "name" text NOT NULL,
 "phone" text,
 "avatar_url" text,
 "role" text DEFAULT 'user'::text NOT NULL,
 "push_token" text,
 "is_active" boolean DEFAULT true NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."reports"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "reporter_id" uuid NOT NULL,
 "target_type" text NOT NULL,
 "target_id" uuid NOT NULL,
 "reason" text NOT NULL,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "reviewed_by" uuid,
 "reviewed_at" timestamp with time zone,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."staff_accounts"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "organizer_id" uuid NOT NULL,
 "user_id" uuid NOT NULL,
 "name" text NOT NULL,
 "is_active" boolean DEFAULT true NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."support_messages"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "name" text NOT NULL,
 "email" text NOT NULL,
 "subject" text NOT NULL,
 "message" text NOT NULL,
 "user_id" uuid,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "admin_note" text,
 "responded_by" uuid,
 "responded_at" timestamp with time zone,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."ticket_scans"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "ticket_id" uuid,
 "event_id" uuid NOT NULL,
 "staff_id" uuid,
 "scanner_name" text,
 "status" text NOT NULL,
 "scanned_at" timestamp with time zone DEFAULT now() NOT NULL,
 "synced" boolean DEFAULT true NOT NULL,
 "device_id" text
);
CREATE TABLE public."ticket_types"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "event_id" uuid NOT NULL,
 "name" text NOT NULL,
 "description" text,
 "price" integer DEFAULT 0 NOT NULL,
 "advantages" text,
 "stock_total" integer NOT NULL,
 "stock_remaining" integer NOT NULL,
 "is_active" boolean DEFAULT true NOT NULL,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public."tickets"(
 "id" uuid DEFAULT uuid_generate_v4() NOT NULL,
 "user_id" uuid NOT NULL,
 "event_id" uuid NOT NULL,
 "ticket_type_id" uuid NOT NULL,
 "ticket_number" text NOT NULL,
 "qr_code" text NOT NULL,
 "quantity" integer DEFAULT 1 NOT NULL,
 "total_price" integer NOT NULL,
 "status" text DEFAULT 'pending'::text NOT NULL,
 "purchased_at" timestamp with time zone,
 "created_at" timestamp with time zone DEFAULT now() NOT NULL,
 "payment_ref" text,
 "reservation_id" uuid
);
ALTER TABLE events ADD CONSTRAINT "events_category_check" CHECK (category = ANY (ARRAY['concerts'::text, 'soirees'::text, 'culture'::text, 'sports'::text, 'workshops'::text, 'gastronomie'::text, 'conferences'::text, 'networking'::text, 'mode'::text, 'famille'::text, 'humour'::text, 'religieux'::text, 'cinema'::text, 'caritatif'::text, 'enfants'::text, 'gaming'::text, 'tournee'::text, 'salon'::text, 'theatre'::text, 'bien_etre'::text, 'festival'::text, 'auto_moto'::text, 'autre'::text]));
ALTER TABLE events ADD CONSTRAINT "events_status_check" CHECK (status = ANY (ARRAY['draft'::text, 'published'::text, 'cancelled'::text, 'past'::text]));
ALTER TABLE events ADD CONSTRAINT "events_valid_duration" CHECK (end_at IS NULL OR start_at IS NOT NULL AND end_at > start_at);
ALTER TABLE journal ADD CONSTRAINT "journal_actor_type_check" CHECK (actor_type = ANY (ARRAY['user'::text, 'organizer'::text, 'admin'::text, 'system'::text]));
ALTER TABLE journal ADD CONSTRAINT "journal_status_check" CHECK (status = ANY (ARRAY['success'::text, 'failure'::text, 'warning'::text]));
ALTER TABLE journal ADD CONSTRAINT "journal_target_type_check" CHECK (target_type = ANY (ARRAY['user'::text, 'event'::text, 'ticket'::text, 'organizer'::text, 'payout'::text, 'team_member'::text]));
ALTER TABLE notifications ADD CONSTRAINT "notifications_type_check" CHECK (type = ANY (ARRAY['ticket_purchase'::text, 'event_reminder'::text, 'event_cancelled'::text, 'system'::text]));
ALTER TABLE payments ADD CONSTRAINT "payments_payment_method_check" CHECK (payment_method = ANY (ARRAY['wave'::text, 'orange_money'::text, 'mtn_money'::text, 'moov_money'::text, 'card'::text, 'checkout'::text]));
ALTER TABLE payments ADD CONSTRAINT "payments_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'success'::text, 'failed'::text, 'refunded'::text]));
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_amount_check" CHECK (amount > 0);
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_method_check" CHECK (method = ANY (ARRAY['mtn_momo'::text, 'orange_money'::text, 'wave'::text, 'bank_transfer'::text]));
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'approved'::text, 'paid'::text, 'rejected'::text]));
ALTER TABLE profiles ADD CONSTRAINT "profiles_role_check" CHECK (role = ANY (ARRAY['user'::text, 'organizer'::text, 'staff'::text, 'admin'::text, 'super_admin'::text]));
ALTER TABLE reports ADD CONSTRAINT "reports_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'reviewed'::text, 'dismissed'::text]));
ALTER TABLE reports ADD CONSTRAINT "reports_target_type_check" CHECK (target_type = ANY (ARRAY['event'::text, 'user'::text, 'organizer'::text]));
ALTER TABLE ticket_types ADD CONSTRAINT "stock_check" CHECK (stock_remaining >= 0 AND stock_remaining <= stock_total);
ALTER TABLE support_messages ADD CONSTRAINT "support_messages_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'responded'::text, 'closed'::text]));
ALTER TABLE ticket_scans ADD CONSTRAINT "ticket_scans_status_check" CHECK (status = ANY (ARRAY['valid'::text, 'already_used'::text, 'invalid'::text]));
ALTER TABLE tickets ADD CONSTRAINT "tickets_status_check" CHECK (status = ANY (ARRAY['pending'::text, 'valid'::text, 'used'::text, 'expired'::text, 'cancelled'::text]));
ALTER TABLE admin_actions ADD CONSTRAINT "admin_actions_pkey" PRIMARY KEY (id);
ALTER TABLE event_staff_assignments ADD CONSTRAINT "event_staff_assignments_pkey" PRIMARY KEY (id);
ALTER TABLE events ADD CONSTRAINT "events_pkey" PRIMARY KEY (id);
ALTER TABLE favorites ADD CONSTRAINT "favorites_pkey" PRIMARY KEY (id);
ALTER TABLE journal ADD CONSTRAINT "journal_pkey" PRIMARY KEY (id);
ALTER TABLE notifications ADD CONSTRAINT "notifications_pkey" PRIMARY KEY (id);
ALTER TABLE organizers ADD CONSTRAINT "organizers_pkey" PRIMARY KEY (id);
ALTER TABLE page_contents ADD CONSTRAINT "page_contents_pkey" PRIMARY KEY (key);
ALTER TABLE payments ADD CONSTRAINT "payments_pkey" PRIMARY KEY (id);
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_pkey" PRIMARY KEY (id);
ALTER TABLE profiles ADD CONSTRAINT "profiles_pkey" PRIMARY KEY (id);
ALTER TABLE reports ADD CONSTRAINT "reports_pkey" PRIMARY KEY (id);
ALTER TABLE staff_accounts ADD CONSTRAINT "staff_accounts_pkey" PRIMARY KEY (id);
ALTER TABLE support_messages ADD CONSTRAINT "support_messages_pkey" PRIMARY KEY (id);
ALTER TABLE ticket_scans ADD CONSTRAINT "ticket_scans_pkey" PRIMARY KEY (id);
ALTER TABLE ticket_types ADD CONSTRAINT "ticket_types_pkey" PRIMARY KEY (id);
ALTER TABLE tickets ADD CONSTRAINT "tickets_pkey" PRIMARY KEY (id);
ALTER TABLE event_staff_assignments ADD CONSTRAINT "event_staff_assignments_event_id_staff_id_key" UNIQUE (event_id, staff_id);
ALTER TABLE favorites ADD CONSTRAINT "favorites_user_id_event_id_key" UNIQUE (user_id, event_id);
ALTER TABLE organizers ADD CONSTRAINT "organizers_user_id_key" UNIQUE (user_id);
ALTER TABLE staff_accounts ADD CONSTRAINT "staff_accounts_organizer_id_user_id_key" UNIQUE (organizer_id, user_id);
ALTER TABLE tickets ADD CONSTRAINT "tickets_qr_code_key" UNIQUE (qr_code);
ALTER TABLE tickets ADD CONSTRAINT "tickets_ticket_number_key" UNIQUE (ticket_number);
ALTER TABLE admin_actions ADD CONSTRAINT "admin_actions_admin_id_fkey" FOREIGN KEY (admin_id) REFERENCES profiles(id);
ALTER TABLE event_staff_assignments ADD CONSTRAINT "event_staff_assignments_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE;
ALTER TABLE event_staff_assignments ADD CONSTRAINT "event_staff_assignments_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES staff_accounts(id) ON DELETE CASCADE;
ALTER TABLE events ADD CONSTRAINT "events_organizer_id_fkey" FOREIGN KEY (organizer_id) REFERENCES organizers(id) ON DELETE CASCADE;
ALTER TABLE favorites ADD CONSTRAINT "favorites_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE;
ALTER TABLE favorites ADD CONSTRAINT "favorites_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE notifications ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE organizers ADD CONSTRAINT "organizers_approved_by_fkey" FOREIGN KEY (approved_by) REFERENCES profiles(id);
ALTER TABLE organizers ADD CONSTRAINT "organizers_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE page_contents ADD CONSTRAINT "page_contents_updated_by_fkey" FOREIGN KEY (updated_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE payments ADD CONSTRAINT "payments_ticket_id_fkey" FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE;
ALTER TABLE payments ADD CONSTRAINT "payments_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_organizer_id_fkey" FOREIGN KEY (organizer_id) REFERENCES organizers(id) ON DELETE CASCADE;
ALTER TABLE payout_requests ADD CONSTRAINT "payout_requests_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE profiles ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE reports ADD CONSTRAINT "reports_reporter_id_fkey" FOREIGN KEY (reporter_id) REFERENCES profiles(id);
ALTER TABLE reports ADD CONSTRAINT "reports_reviewed_by_fkey" FOREIGN KEY (reviewed_by) REFERENCES profiles(id);
ALTER TABLE staff_accounts ADD CONSTRAINT "staff_accounts_organizer_id_fkey" FOREIGN KEY (organizer_id) REFERENCES organizers(id) ON DELETE CASCADE;
ALTER TABLE staff_accounts ADD CONSTRAINT "staff_accounts_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE support_messages ADD CONSTRAINT "support_messages_responded_by_fkey" FOREIGN KEY (responded_by) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE support_messages ADD CONSTRAINT "support_messages_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE ticket_scans ADD CONSTRAINT "ticket_scans_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id);
ALTER TABLE ticket_scans ADD CONSTRAINT "ticket_scans_staff_id_fkey" FOREIGN KEY (staff_id) REFERENCES profiles(id);
ALTER TABLE ticket_scans ADD CONSTRAINT "ticket_scans_ticket_id_fkey" FOREIGN KEY (ticket_id) REFERENCES tickets(id);
ALTER TABLE ticket_types ADD CONSTRAINT "ticket_types_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE;
ALTER TABLE tickets ADD CONSTRAINT "tickets_event_id_fkey" FOREIGN KEY (event_id) REFERENCES events(id);
ALTER TABLE tickets ADD CONSTRAINT "tickets_ticket_type_id_fkey" FOREIGN KEY (ticket_type_id) REFERENCES ticket_types(id);
ALTER TABLE tickets ADD CONSTRAINT "tickets_user_id_fkey" FOREIGN KEY (user_id) REFERENCES profiles(id);
CREATE INDEX idx_assignments_event ON public.event_staff_assignments USING btree (event_id);
CREATE INDEX idx_assignments_staff ON public.event_staff_assignments USING btree (staff_id);
CREATE INDEX idx_events_category ON public.events USING btree (category);
CREATE INDEX idx_events_date ON public.events USING btree (event_date);
CREATE INDEX idx_events_organizer ON public.events USING btree (organizer_id);
CREATE INDEX idx_events_status ON public.events USING btree (status);
CREATE INDEX idx_favorites_user ON public.favorites USING btree (user_id);
CREATE INDEX idx_journal_action ON public.journal USING btree (action);
CREATE INDEX idx_journal_actor_id ON public.journal USING btree (actor_id);
CREATE INDEX idx_journal_actor_type ON public.journal USING btree (actor_type);
CREATE INDEX idx_journal_created_at ON public.journal USING btree (created_at DESC);
CREATE INDEX idx_journal_status ON public.journal USING btree (status);
CREATE INDEX idx_notifications_user ON public.notifications USING btree (user_id, is_read);
CREATE INDEX idx_payments_status ON public.payments USING btree (status);
CREATE INDEX idx_payout_requests_created_at ON public.payout_requests USING btree (created_at DESC);
CREATE INDEX idx_payout_requests_organizer ON public.payout_requests USING btree (organizer_id);
CREATE INDEX idx_payout_requests_status ON public.payout_requests USING btree (status);
CREATE INDEX idx_scans_event ON public.ticket_scans USING btree (event_id);
CREATE INDEX idx_scans_ticket ON public.ticket_scans USING btree (ticket_id);
CREATE INDEX idx_staff_organizer ON public.staff_accounts USING btree (organizer_id);
CREATE INDEX idx_support_messages_created_at ON public.support_messages USING btree (created_at DESC);
CREATE INDEX idx_support_messages_status ON public.support_messages USING btree (status);
CREATE INDEX idx_ticket_scans_event ON public.ticket_scans USING btree (event_id);
CREATE INDEX idx_ticket_scans_scanned_at ON public.ticket_scans USING btree (scanned_at);
CREATE INDEX idx_ticket_types_event ON public.ticket_types USING btree (event_id);
CREATE INDEX idx_tickets_event ON public.tickets USING btree (event_id);
CREATE INDEX idx_tickets_qr ON public.tickets USING btree (qr_code);
CREATE INDEX idx_tickets_status ON public.tickets USING btree (status);
CREATE INDEX idx_tickets_user ON public.tickets USING btree (user_id);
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
CREATE OR REPLACE FUNCTION public.fn_log_event_create()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO journal(actor_type,action,target_type,target_id,target_label,status,metadata)
  VALUES ('organizer','event.create','event',NEW.id::text,NEW.title,'success',
    jsonb_build_object('category',NEW.category,'status',NEW.status));
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.fn_log_organizer_register()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO journal(actor_type,actor_id,action,target_type,target_id,target_label,status)
  VALUES ('organizer',NEW.user_id,'organizer.register','organizer',NEW.id::text,NEW.name,'success');
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.fn_log_ticket_purchase()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO journal(actor_type,actor_id,action,target_type,target_id,target_label,status,metadata)
  VALUES ('user',NEW.user_id,'ticket.purchase','ticket',NEW.id::text,NEW.id::text,'success',
    jsonb_build_object('event_id',NEW.event_id,'ticket_type_id',NEW.ticket_type_id));
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.fn_log_user_register()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  INSERT INTO journal(actor_type,actor_id,actor_name,action,target_type,target_id,target_label,status)
  VALUES ('user',NEW.id,NEW.name,'user.register','user',NEW.id::text,NEW.name,'success');
  RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.generate_ticket_number()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  next_num BIGINT;
  ticket_num TEXT;
BEGIN
  -- Utilise une séquence PostgreSQL — garantit l'unicité même en parallèle
  next_num := nextval('ticket_number_seq');
  
  ticket_num := '#LGO-' || TO_CHAR(EXTRACT(YEAR FROM NOW()), 'FM9999') 
                || '-' || LPAD(next_num::TEXT, 5, '0');
  RETURN ticket_num;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare
  v_requested text := new.raw_user_meta_data->>'role';
  v_role      text;
begin
  if v_requested = 'organizer' then
    v_role := 'organizer';
  else
    v_role := 'user';
  end if;

  insert into public.profiles (id, name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    v_role
  )
  on conflict (id) do nothing;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.log_ticket_journal()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_name text;
begin
  select p.name into v_name from public.profiles p where p.id = NEW.user_id;

  -- Achat réussi : le billet devient 'valid'
  if (TG_OP = 'INSERT' and NEW.status = 'valid')
     or (TG_OP = 'UPDATE' and NEW.status = 'valid' and OLD.status is distinct from 'valid') then
    insert into public.journal
      (actor_type, actor_id, actor_name, action, target_type, target_id, target_label, status, metadata)
    values
      ('user', NEW.user_id, v_name, 'ticket.purchase', 'ticket', NEW.id, NEW.ticket_number, 'success',
       jsonb_build_object('total_price', NEW.total_price));

  -- Achat abandonné/échoué : 'pending' → 'cancelled'
  elsif (TG_OP = 'UPDATE' and NEW.status = 'cancelled' and OLD.status = 'pending') then
    insert into public.journal
      (actor_type, actor_id, actor_name, action, target_type, target_id, target_label, status, metadata)
    values
      ('user', NEW.user_id, v_name, 'ticket.purchase', 'ticket', NEW.id, NEW.ticket_number, 'failure',
       jsonb_build_object('reason', 'paiement non finalisé'));
  end if;

  return NEW;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.prevent_profile_privilege_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
  if coalesce(auth.role(), '') in ('authenticated', 'anon') then
    new.role      := old.role;
    new.is_active := old.is_active;
  end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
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
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER tr_log_event_create AFTER INSERT ON events FOR EACH ROW EXECUTE FUNCTION fn_log_event_create();
CREATE TRIGGER tr_log_organizer_register AFTER INSERT ON organizers FOR EACH ROW EXECUTE FUNCTION fn_log_organizer_register();
CREATE TRIGGER tr_log_ticket_journal AFTER INSERT OR UPDATE OF status ON tickets FOR EACH ROW EXECUTE FUNCTION log_ticket_journal();
CREATE TRIGGER tr_log_user_register AFTER INSERT ON profiles FOR EACH ROW EXECUTE FUNCTION fn_log_user_register();
CREATE TRIGGER tr_prevent_profile_privilege_change BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION prevent_profile_privilege_change();
CREATE TRIGGER trg_payout_requests_set_updated_at BEFORE UPDATE ON payout_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE VIEW public."public_profiles" WITH (security_invoker=true) AS  SELECT id,
    name,
    avatar_url
   FROM profiles;
ALTER TABLE public."admin_actions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."event_staff_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."favorites" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."journal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."organizers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."page_contents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."payout_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."reports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."staff_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."support_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ticket_scans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."ticket_types" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."tickets" ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin_actions_admin_only" ON public."admin_actions" AS PERMISSIVE FOR ALL TO PUBLIC USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'super_admin'::text]))))));
CREATE POLICY "assignments_organizer" ON public."event_staff_assignments" AS PERMISSIVE FOR ALL TO PUBLIC USING (((event_id IN ( SELECT e.id
   FROM (events e
     JOIN organizers o ON ((o.id = e.organizer_id)))
  WHERE (o.user_id = auth.uid()))) OR (staff_id IN ( SELECT staff_accounts.id
   FROM staff_accounts
  WHERE (staff_accounts.user_id = auth.uid())))));
CREATE POLICY "Organisateur gère ses événements" ON public."events" AS PERMISSIVE FOR ALL TO PUBLIC USING ((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))));
CREATE POLICY "Organisateur voit ses événements" ON public."events" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))));
CREATE POLICY "events_all_organizer" ON public."events" AS PERMISSIVE FOR ALL TO PUBLIC USING ((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))));
CREATE POLICY "events_select_published" ON public."events" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((status = 'published'::text) OR (organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid())))));
CREATE POLICY "Événements publiés sont publics" ON public."events" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((status = 'published'::text));
CREATE POLICY "Favoris par propriétaire" ON public."favorites" AS PERMISSIVE FOR ALL TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "favorites_own" ON public."favorites" AS PERMISSIVE FOR ALL TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "admin_read_journal" ON public."journal" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.role() = 'service_role'::text));
CREATE POLICY "Notifications personnelles" ON public."notifications" AS PERMISSIVE FOR ALL TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "notifications_own" ON public."notifications" AS PERMISSIVE FOR ALL TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "organizers_select_own" ON public."organizers" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "organizers_select_public" ON public."organizers" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((is_suspended = false));
CREATE POLICY "page_contents_select_public" ON public."page_contents" AS PERMISSIVE FOR SELECT TO PUBLIC USING (true);
CREATE POLICY "payouts_organizer_insert" ON public."payout_requests" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))));
CREATE POLICY "payouts_organizer_select" ON public."payout_requests" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))));
CREATE POLICY "Profil modifiable par son propriétaire" ON public."profiles" AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((auth.uid() = id));
CREATE POLICY "Profil visible par son propriétaire" ON public."profiles" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = id));
CREATE POLICY "authenticated_can_read_profiles" ON public."profiles" AS PERMISSIVE FOR SELECT TO "authenticated" USING (true);
CREATE POLICY "profiles_select_own" ON public."profiles" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((auth.uid() = id));
CREATE POLICY "profiles_update_own" ON public."profiles" AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((auth.uid() = id));
CREATE POLICY "reports_insert_authenticated" ON public."reports" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((reporter_id = auth.uid()));
CREATE POLICY "reports_select_own" ON public."reports" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((reporter_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.role = ANY (ARRAY['admin'::text, 'super_admin'::text])))))));
CREATE POLICY "staff_accounts_select" ON public."staff_accounts" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((organizer_id IN ( SELECT organizers.id
   FROM organizers
  WHERE (organizers.user_id = auth.uid()))) OR (user_id = auth.uid())));
CREATE POLICY "support_messages_insert_public" ON public."support_messages" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK (true);
CREATE POLICY "Staff peut créer des scans" ON public."ticket_scans" AS PERMISSIVE FOR INSERT TO PUBLIC WITH CHECK ((staff_id = auth.uid()));
CREATE POLICY "Staff voit les scans de son orga" ON public."ticket_scans" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((staff_id = auth.uid()));
CREATE POLICY "ticket_scans_select" ON public."ticket_scans" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((staff_id = auth.uid()) OR (event_id IN ( SELECT e.id
   FROM (events e
     JOIN organizers o ON ((o.id = e.organizer_id)))
  WHERE (o.user_id = auth.uid())))));
CREATE POLICY "ticket_scans_staff" ON public."ticket_scans" AS PERMISSIVE FOR ALL TO PUBLIC USING (((staff_id = auth.uid()) OR (event_id IN ( SELECT esa.event_id
   FROM (event_staff_assignments esa
     JOIN staff_accounts sa ON ((sa.id = esa.staff_id)))
  WHERE (sa.user_id = auth.uid())))));
CREATE POLICY "Types de billets publics" ON public."ticket_types" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((event_id IN ( SELECT events.id
   FROM events
  WHERE (events.status = 'published'::text))));
CREATE POLICY "ticket_types_select" ON public."ticket_types" AS PERMISSIVE FOR SELECT TO PUBLIC USING (true);
CREATE POLICY "Utilisateur voit ses billets" ON public."tickets" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((user_id = auth.uid()));
CREATE POLICY "tickets_select" ON public."tickets" AS PERMISSIVE FOR SELECT TO PUBLIC USING (((user_id = auth.uid()) OR (event_id IN ( SELECT e.id
   FROM (events e
     JOIN organizers o ON ((o.id = e.organizer_id)))
  WHERE (o.user_id = auth.uid())))));
CREATE POLICY "tickets_staff_scan" ON public."tickets" AS PERMISSIVE FOR SELECT TO PUBLIC USING ((event_id IN ( SELECT esa.event_id
   FROM (event_staff_assignments esa
     JOIN staff_accounts sa ON ((sa.id = esa.staff_id)))
  WHERE (sa.user_id = auth.uid()))));
CREATE POLICY "tickets_staff_update" ON public."tickets" AS PERMISSIVE FOR UPDATE TO PUBLIC USING ((event_id IN ( SELECT esa.event_id
   FROM (event_staff_assignments esa
     JOIN staff_accounts sa ON ((sa.id = esa.staff_id)))
  WHERE (sa.user_id = auth.uid()))));
GRANT DELETE ON TABLE public."admin_actions" TO "anon";
GRANT INSERT ON TABLE public."admin_actions" TO "anon";
GRANT MAINTAIN ON TABLE public."admin_actions" TO "anon";
GRANT REFERENCES ON TABLE public."admin_actions" TO "anon";
GRANT SELECT ON TABLE public."admin_actions" TO "anon";
GRANT TRIGGER ON TABLE public."admin_actions" TO "anon";
GRANT TRUNCATE ON TABLE public."admin_actions" TO "anon";
GRANT UPDATE ON TABLE public."admin_actions" TO "anon";
GRANT DELETE ON TABLE public."admin_actions" TO "authenticated";
GRANT INSERT ON TABLE public."admin_actions" TO "authenticated";
GRANT MAINTAIN ON TABLE public."admin_actions" TO "authenticated";
GRANT REFERENCES ON TABLE public."admin_actions" TO "authenticated";
GRANT SELECT ON TABLE public."admin_actions" TO "authenticated";
GRANT TRIGGER ON TABLE public."admin_actions" TO "authenticated";
GRANT TRUNCATE ON TABLE public."admin_actions" TO "authenticated";
GRANT UPDATE ON TABLE public."admin_actions" TO "authenticated";
GRANT DELETE ON TABLE public."admin_actions" TO "service_role";
GRANT INSERT ON TABLE public."admin_actions" TO "service_role";
GRANT MAINTAIN ON TABLE public."admin_actions" TO "service_role";
GRANT REFERENCES ON TABLE public."admin_actions" TO "service_role";
GRANT SELECT ON TABLE public."admin_actions" TO "service_role";
GRANT TRIGGER ON TABLE public."admin_actions" TO "service_role";
GRANT TRUNCATE ON TABLE public."admin_actions" TO "service_role";
GRANT UPDATE ON TABLE public."admin_actions" TO "service_role";
GRANT DELETE ON TABLE public."event_staff_assignments" TO "anon";
GRANT INSERT ON TABLE public."event_staff_assignments" TO "anon";
GRANT MAINTAIN ON TABLE public."event_staff_assignments" TO "anon";
GRANT REFERENCES ON TABLE public."event_staff_assignments" TO "anon";
GRANT SELECT ON TABLE public."event_staff_assignments" TO "anon";
GRANT TRIGGER ON TABLE public."event_staff_assignments" TO "anon";
GRANT TRUNCATE ON TABLE public."event_staff_assignments" TO "anon";
GRANT UPDATE ON TABLE public."event_staff_assignments" TO "anon";
GRANT DELETE ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT INSERT ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT MAINTAIN ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT REFERENCES ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT SELECT ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT TRIGGER ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT TRUNCATE ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT UPDATE ON TABLE public."event_staff_assignments" TO "authenticated";
GRANT DELETE ON TABLE public."event_staff_assignments" TO "service_role";
GRANT INSERT ON TABLE public."event_staff_assignments" TO "service_role";
GRANT MAINTAIN ON TABLE public."event_staff_assignments" TO "service_role";
GRANT REFERENCES ON TABLE public."event_staff_assignments" TO "service_role";
GRANT SELECT ON TABLE public."event_staff_assignments" TO "service_role";
GRANT TRIGGER ON TABLE public."event_staff_assignments" TO "service_role";
GRANT TRUNCATE ON TABLE public."event_staff_assignments" TO "service_role";
GRANT UPDATE ON TABLE public."event_staff_assignments" TO "service_role";
GRANT DELETE ON TABLE public."events" TO "anon";
GRANT INSERT ON TABLE public."events" TO "anon";
GRANT MAINTAIN ON TABLE public."events" TO "anon";
GRANT REFERENCES ON TABLE public."events" TO "anon";
GRANT SELECT ON TABLE public."events" TO "anon";
GRANT TRIGGER ON TABLE public."events" TO "anon";
GRANT TRUNCATE ON TABLE public."events" TO "anon";
GRANT UPDATE ON TABLE public."events" TO "anon";
GRANT DELETE ON TABLE public."events" TO "authenticated";
GRANT INSERT ON TABLE public."events" TO "authenticated";
GRANT MAINTAIN ON TABLE public."events" TO "authenticated";
GRANT REFERENCES ON TABLE public."events" TO "authenticated";
GRANT SELECT ON TABLE public."events" TO "authenticated";
GRANT TRIGGER ON TABLE public."events" TO "authenticated";
GRANT TRUNCATE ON TABLE public."events" TO "authenticated";
GRANT UPDATE ON TABLE public."events" TO "authenticated";
GRANT DELETE ON TABLE public."events" TO "service_role";
GRANT INSERT ON TABLE public."events" TO "service_role";
GRANT MAINTAIN ON TABLE public."events" TO "service_role";
GRANT REFERENCES ON TABLE public."events" TO "service_role";
GRANT SELECT ON TABLE public."events" TO "service_role";
GRANT TRIGGER ON TABLE public."events" TO "service_role";
GRANT TRUNCATE ON TABLE public."events" TO "service_role";
GRANT UPDATE ON TABLE public."events" TO "service_role";
GRANT DELETE ON TABLE public."favorites" TO "anon";
GRANT INSERT ON TABLE public."favorites" TO "anon";
GRANT MAINTAIN ON TABLE public."favorites" TO "anon";
GRANT REFERENCES ON TABLE public."favorites" TO "anon";
GRANT SELECT ON TABLE public."favorites" TO "anon";
GRANT TRIGGER ON TABLE public."favorites" TO "anon";
GRANT TRUNCATE ON TABLE public."favorites" TO "anon";
GRANT UPDATE ON TABLE public."favorites" TO "anon";
GRANT DELETE ON TABLE public."favorites" TO "authenticated";
GRANT INSERT ON TABLE public."favorites" TO "authenticated";
GRANT MAINTAIN ON TABLE public."favorites" TO "authenticated";
GRANT REFERENCES ON TABLE public."favorites" TO "authenticated";
GRANT SELECT ON TABLE public."favorites" TO "authenticated";
GRANT TRIGGER ON TABLE public."favorites" TO "authenticated";
GRANT TRUNCATE ON TABLE public."favorites" TO "authenticated";
GRANT UPDATE ON TABLE public."favorites" TO "authenticated";
GRANT DELETE ON TABLE public."favorites" TO "service_role";
GRANT INSERT ON TABLE public."favorites" TO "service_role";
GRANT MAINTAIN ON TABLE public."favorites" TO "service_role";
GRANT REFERENCES ON TABLE public."favorites" TO "service_role";
GRANT SELECT ON TABLE public."favorites" TO "service_role";
GRANT TRIGGER ON TABLE public."favorites" TO "service_role";
GRANT TRUNCATE ON TABLE public."favorites" TO "service_role";
GRANT UPDATE ON TABLE public."favorites" TO "service_role";
GRANT DELETE ON TABLE public."journal" TO "anon";
GRANT INSERT ON TABLE public."journal" TO "anon";
GRANT MAINTAIN ON TABLE public."journal" TO "anon";
GRANT REFERENCES ON TABLE public."journal" TO "anon";
GRANT SELECT ON TABLE public."journal" TO "anon";
GRANT TRIGGER ON TABLE public."journal" TO "anon";
GRANT TRUNCATE ON TABLE public."journal" TO "anon";
GRANT UPDATE ON TABLE public."journal" TO "anon";
GRANT DELETE ON TABLE public."journal" TO "authenticated";
GRANT INSERT ON TABLE public."journal" TO "authenticated";
GRANT MAINTAIN ON TABLE public."journal" TO "authenticated";
GRANT REFERENCES ON TABLE public."journal" TO "authenticated";
GRANT SELECT ON TABLE public."journal" TO "authenticated";
GRANT TRIGGER ON TABLE public."journal" TO "authenticated";
GRANT TRUNCATE ON TABLE public."journal" TO "authenticated";
GRANT UPDATE ON TABLE public."journal" TO "authenticated";
GRANT DELETE ON TABLE public."journal" TO "service_role";
GRANT INSERT ON TABLE public."journal" TO "service_role";
GRANT MAINTAIN ON TABLE public."journal" TO "service_role";
GRANT REFERENCES ON TABLE public."journal" TO "service_role";
GRANT SELECT ON TABLE public."journal" TO "service_role";
GRANT TRIGGER ON TABLE public."journal" TO "service_role";
GRANT TRUNCATE ON TABLE public."journal" TO "service_role";
GRANT UPDATE ON TABLE public."journal" TO "service_role";
GRANT DELETE ON TABLE public."notifications" TO "anon";
GRANT INSERT ON TABLE public."notifications" TO "anon";
GRANT MAINTAIN ON TABLE public."notifications" TO "anon";
GRANT REFERENCES ON TABLE public."notifications" TO "anon";
GRANT SELECT ON TABLE public."notifications" TO "anon";
GRANT TRIGGER ON TABLE public."notifications" TO "anon";
GRANT TRUNCATE ON TABLE public."notifications" TO "anon";
GRANT UPDATE ON TABLE public."notifications" TO "anon";
GRANT DELETE ON TABLE public."notifications" TO "authenticated";
GRANT INSERT ON TABLE public."notifications" TO "authenticated";
GRANT MAINTAIN ON TABLE public."notifications" TO "authenticated";
GRANT REFERENCES ON TABLE public."notifications" TO "authenticated";
GRANT SELECT ON TABLE public."notifications" TO "authenticated";
GRANT TRIGGER ON TABLE public."notifications" TO "authenticated";
GRANT TRUNCATE ON TABLE public."notifications" TO "authenticated";
GRANT UPDATE ON TABLE public."notifications" TO "authenticated";
GRANT DELETE ON TABLE public."notifications" TO "service_role";
GRANT INSERT ON TABLE public."notifications" TO "service_role";
GRANT MAINTAIN ON TABLE public."notifications" TO "service_role";
GRANT REFERENCES ON TABLE public."notifications" TO "service_role";
GRANT SELECT ON TABLE public."notifications" TO "service_role";
GRANT TRIGGER ON TABLE public."notifications" TO "service_role";
GRANT TRUNCATE ON TABLE public."notifications" TO "service_role";
GRANT UPDATE ON TABLE public."notifications" TO "service_role";
GRANT DELETE ON TABLE public."organizers" TO "anon";
GRANT INSERT ON TABLE public."organizers" TO "anon";
GRANT MAINTAIN ON TABLE public."organizers" TO "anon";
GRANT REFERENCES ON TABLE public."organizers" TO "anon";
GRANT SELECT ON TABLE public."organizers" TO "anon";
GRANT TRIGGER ON TABLE public."organizers" TO "anon";
GRANT TRUNCATE ON TABLE public."organizers" TO "anon";
GRANT UPDATE ON TABLE public."organizers" TO "anon";
GRANT DELETE ON TABLE public."organizers" TO "authenticated";
GRANT INSERT ON TABLE public."organizers" TO "authenticated";
GRANT MAINTAIN ON TABLE public."organizers" TO "authenticated";
GRANT REFERENCES ON TABLE public."organizers" TO "authenticated";
GRANT SELECT ON TABLE public."organizers" TO "authenticated";
GRANT TRIGGER ON TABLE public."organizers" TO "authenticated";
GRANT TRUNCATE ON TABLE public."organizers" TO "authenticated";
GRANT UPDATE ON TABLE public."organizers" TO "authenticated";
GRANT DELETE ON TABLE public."organizers" TO "service_role";
GRANT INSERT ON TABLE public."organizers" TO "service_role";
GRANT MAINTAIN ON TABLE public."organizers" TO "service_role";
GRANT REFERENCES ON TABLE public."organizers" TO "service_role";
GRANT SELECT ON TABLE public."organizers" TO "service_role";
GRANT TRIGGER ON TABLE public."organizers" TO "service_role";
GRANT TRUNCATE ON TABLE public."organizers" TO "service_role";
GRANT UPDATE ON TABLE public."organizers" TO "service_role";
GRANT DELETE ON TABLE public."page_contents" TO "anon";
GRANT INSERT ON TABLE public."page_contents" TO "anon";
GRANT MAINTAIN ON TABLE public."page_contents" TO "anon";
GRANT REFERENCES ON TABLE public."page_contents" TO "anon";
GRANT SELECT ON TABLE public."page_contents" TO "anon";
GRANT TRIGGER ON TABLE public."page_contents" TO "anon";
GRANT TRUNCATE ON TABLE public."page_contents" TO "anon";
GRANT UPDATE ON TABLE public."page_contents" TO "anon";
GRANT DELETE ON TABLE public."page_contents" TO "authenticated";
GRANT INSERT ON TABLE public."page_contents" TO "authenticated";
GRANT MAINTAIN ON TABLE public."page_contents" TO "authenticated";
GRANT REFERENCES ON TABLE public."page_contents" TO "authenticated";
GRANT SELECT ON TABLE public."page_contents" TO "authenticated";
GRANT TRIGGER ON TABLE public."page_contents" TO "authenticated";
GRANT TRUNCATE ON TABLE public."page_contents" TO "authenticated";
GRANT UPDATE ON TABLE public."page_contents" TO "authenticated";
GRANT DELETE ON TABLE public."page_contents" TO "service_role";
GRANT INSERT ON TABLE public."page_contents" TO "service_role";
GRANT MAINTAIN ON TABLE public."page_contents" TO "service_role";
GRANT REFERENCES ON TABLE public."page_contents" TO "service_role";
GRANT SELECT ON TABLE public."page_contents" TO "service_role";
GRANT TRIGGER ON TABLE public."page_contents" TO "service_role";
GRANT TRUNCATE ON TABLE public."page_contents" TO "service_role";
GRANT UPDATE ON TABLE public."page_contents" TO "service_role";
GRANT DELETE ON TABLE public."payments" TO "anon";
GRANT INSERT ON TABLE public."payments" TO "anon";
GRANT MAINTAIN ON TABLE public."payments" TO "anon";
GRANT REFERENCES ON TABLE public."payments" TO "anon";
GRANT SELECT ON TABLE public."payments" TO "anon";
GRANT TRIGGER ON TABLE public."payments" TO "anon";
GRANT TRUNCATE ON TABLE public."payments" TO "anon";
GRANT UPDATE ON TABLE public."payments" TO "anon";
GRANT DELETE ON TABLE public."payments" TO "authenticated";
GRANT INSERT ON TABLE public."payments" TO "authenticated";
GRANT MAINTAIN ON TABLE public."payments" TO "authenticated";
GRANT REFERENCES ON TABLE public."payments" TO "authenticated";
GRANT SELECT ON TABLE public."payments" TO "authenticated";
GRANT TRIGGER ON TABLE public."payments" TO "authenticated";
GRANT TRUNCATE ON TABLE public."payments" TO "authenticated";
GRANT UPDATE ON TABLE public."payments" TO "authenticated";
GRANT DELETE ON TABLE public."payments" TO "service_role";
GRANT INSERT ON TABLE public."payments" TO "service_role";
GRANT MAINTAIN ON TABLE public."payments" TO "service_role";
GRANT REFERENCES ON TABLE public."payments" TO "service_role";
GRANT SELECT ON TABLE public."payments" TO "service_role";
GRANT TRIGGER ON TABLE public."payments" TO "service_role";
GRANT TRUNCATE ON TABLE public."payments" TO "service_role";
GRANT UPDATE ON TABLE public."payments" TO "service_role";
GRANT DELETE ON TABLE public."payout_requests" TO "anon";
GRANT INSERT ON TABLE public."payout_requests" TO "anon";
GRANT MAINTAIN ON TABLE public."payout_requests" TO "anon";
GRANT REFERENCES ON TABLE public."payout_requests" TO "anon";
GRANT SELECT ON TABLE public."payout_requests" TO "anon";
GRANT TRIGGER ON TABLE public."payout_requests" TO "anon";
GRANT TRUNCATE ON TABLE public."payout_requests" TO "anon";
GRANT UPDATE ON TABLE public."payout_requests" TO "anon";
GRANT DELETE ON TABLE public."payout_requests" TO "authenticated";
GRANT INSERT ON TABLE public."payout_requests" TO "authenticated";
GRANT MAINTAIN ON TABLE public."payout_requests" TO "authenticated";
GRANT REFERENCES ON TABLE public."payout_requests" TO "authenticated";
GRANT SELECT ON TABLE public."payout_requests" TO "authenticated";
GRANT TRIGGER ON TABLE public."payout_requests" TO "authenticated";
GRANT TRUNCATE ON TABLE public."payout_requests" TO "authenticated";
GRANT UPDATE ON TABLE public."payout_requests" TO "authenticated";
GRANT DELETE ON TABLE public."payout_requests" TO "service_role";
GRANT INSERT ON TABLE public."payout_requests" TO "service_role";
GRANT MAINTAIN ON TABLE public."payout_requests" TO "service_role";
GRANT REFERENCES ON TABLE public."payout_requests" TO "service_role";
GRANT SELECT ON TABLE public."payout_requests" TO "service_role";
GRANT TRIGGER ON TABLE public."payout_requests" TO "service_role";
GRANT TRUNCATE ON TABLE public."payout_requests" TO "service_role";
GRANT UPDATE ON TABLE public."payout_requests" TO "service_role";
GRANT DELETE ON TABLE public."profiles" TO "anon";
GRANT INSERT ON TABLE public."profiles" TO "anon";
GRANT MAINTAIN ON TABLE public."profiles" TO "anon";
GRANT REFERENCES ON TABLE public."profiles" TO "anon";
GRANT TRIGGER ON TABLE public."profiles" TO "anon";
GRANT TRUNCATE ON TABLE public."profiles" TO "anon";
GRANT UPDATE ON TABLE public."profiles" TO "anon";
GRANT DELETE ON TABLE public."profiles" TO "authenticated";
GRANT INSERT ON TABLE public."profiles" TO "authenticated";
GRANT MAINTAIN ON TABLE public."profiles" TO "authenticated";
GRANT REFERENCES ON TABLE public."profiles" TO "authenticated";
GRANT TRIGGER ON TABLE public."profiles" TO "authenticated";
GRANT TRUNCATE ON TABLE public."profiles" TO "authenticated";
GRANT UPDATE ON TABLE public."profiles" TO "authenticated";
GRANT DELETE ON TABLE public."profiles" TO "service_role";
GRANT INSERT ON TABLE public."profiles" TO "service_role";
GRANT MAINTAIN ON TABLE public."profiles" TO "service_role";
GRANT REFERENCES ON TABLE public."profiles" TO "service_role";
GRANT SELECT ON TABLE public."profiles" TO "service_role";
GRANT TRIGGER ON TABLE public."profiles" TO "service_role";
GRANT TRUNCATE ON TABLE public."profiles" TO "service_role";
GRANT UPDATE ON TABLE public."profiles" TO "service_role";
GRANT DELETE ON TABLE public."public_profiles" TO "anon";
GRANT INSERT ON TABLE public."public_profiles" TO "anon";
GRANT MAINTAIN ON TABLE public."public_profiles" TO "anon";
GRANT REFERENCES ON TABLE public."public_profiles" TO "anon";
GRANT SELECT ON TABLE public."public_profiles" TO "anon";
GRANT TRIGGER ON TABLE public."public_profiles" TO "anon";
GRANT TRUNCATE ON TABLE public."public_profiles" TO "anon";
GRANT UPDATE ON TABLE public."public_profiles" TO "anon";
GRANT DELETE ON TABLE public."public_profiles" TO "authenticated";
GRANT INSERT ON TABLE public."public_profiles" TO "authenticated";
GRANT MAINTAIN ON TABLE public."public_profiles" TO "authenticated";
GRANT REFERENCES ON TABLE public."public_profiles" TO "authenticated";
GRANT SELECT ON TABLE public."public_profiles" TO "authenticated";
GRANT TRIGGER ON TABLE public."public_profiles" TO "authenticated";
GRANT TRUNCATE ON TABLE public."public_profiles" TO "authenticated";
GRANT UPDATE ON TABLE public."public_profiles" TO "authenticated";
GRANT DELETE ON TABLE public."public_profiles" TO "service_role";
GRANT INSERT ON TABLE public."public_profiles" TO "service_role";
GRANT MAINTAIN ON TABLE public."public_profiles" TO "service_role";
GRANT REFERENCES ON TABLE public."public_profiles" TO "service_role";
GRANT SELECT ON TABLE public."public_profiles" TO "service_role";
GRANT TRIGGER ON TABLE public."public_profiles" TO "service_role";
GRANT TRUNCATE ON TABLE public."public_profiles" TO "service_role";
GRANT UPDATE ON TABLE public."public_profiles" TO "service_role";
GRANT DELETE ON TABLE public."reports" TO "anon";
GRANT INSERT ON TABLE public."reports" TO "anon";
GRANT MAINTAIN ON TABLE public."reports" TO "anon";
GRANT REFERENCES ON TABLE public."reports" TO "anon";
GRANT SELECT ON TABLE public."reports" TO "anon";
GRANT TRIGGER ON TABLE public."reports" TO "anon";
GRANT TRUNCATE ON TABLE public."reports" TO "anon";
GRANT UPDATE ON TABLE public."reports" TO "anon";
GRANT DELETE ON TABLE public."reports" TO "authenticated";
GRANT INSERT ON TABLE public."reports" TO "authenticated";
GRANT MAINTAIN ON TABLE public."reports" TO "authenticated";
GRANT REFERENCES ON TABLE public."reports" TO "authenticated";
GRANT SELECT ON TABLE public."reports" TO "authenticated";
GRANT TRIGGER ON TABLE public."reports" TO "authenticated";
GRANT TRUNCATE ON TABLE public."reports" TO "authenticated";
GRANT UPDATE ON TABLE public."reports" TO "authenticated";
GRANT DELETE ON TABLE public."reports" TO "service_role";
GRANT INSERT ON TABLE public."reports" TO "service_role";
GRANT MAINTAIN ON TABLE public."reports" TO "service_role";
GRANT REFERENCES ON TABLE public."reports" TO "service_role";
GRANT SELECT ON TABLE public."reports" TO "service_role";
GRANT TRIGGER ON TABLE public."reports" TO "service_role";
GRANT TRUNCATE ON TABLE public."reports" TO "service_role";
GRANT UPDATE ON TABLE public."reports" TO "service_role";
GRANT DELETE ON TABLE public."staff_accounts" TO "anon";
GRANT INSERT ON TABLE public."staff_accounts" TO "anon";
GRANT MAINTAIN ON TABLE public."staff_accounts" TO "anon";
GRANT REFERENCES ON TABLE public."staff_accounts" TO "anon";
GRANT SELECT ON TABLE public."staff_accounts" TO "anon";
GRANT TRIGGER ON TABLE public."staff_accounts" TO "anon";
GRANT TRUNCATE ON TABLE public."staff_accounts" TO "anon";
GRANT UPDATE ON TABLE public."staff_accounts" TO "anon";
GRANT DELETE ON TABLE public."staff_accounts" TO "authenticated";
GRANT INSERT ON TABLE public."staff_accounts" TO "authenticated";
GRANT MAINTAIN ON TABLE public."staff_accounts" TO "authenticated";
GRANT REFERENCES ON TABLE public."staff_accounts" TO "authenticated";
GRANT SELECT ON TABLE public."staff_accounts" TO "authenticated";
GRANT TRIGGER ON TABLE public."staff_accounts" TO "authenticated";
GRANT TRUNCATE ON TABLE public."staff_accounts" TO "authenticated";
GRANT UPDATE ON TABLE public."staff_accounts" TO "authenticated";
GRANT DELETE ON TABLE public."staff_accounts" TO "service_role";
GRANT INSERT ON TABLE public."staff_accounts" TO "service_role";
GRANT MAINTAIN ON TABLE public."staff_accounts" TO "service_role";
GRANT REFERENCES ON TABLE public."staff_accounts" TO "service_role";
GRANT SELECT ON TABLE public."staff_accounts" TO "service_role";
GRANT TRIGGER ON TABLE public."staff_accounts" TO "service_role";
GRANT TRUNCATE ON TABLE public."staff_accounts" TO "service_role";
GRANT UPDATE ON TABLE public."staff_accounts" TO "service_role";
GRANT DELETE ON TABLE public."support_messages" TO "anon";
GRANT INSERT ON TABLE public."support_messages" TO "anon";
GRANT MAINTAIN ON TABLE public."support_messages" TO "anon";
GRANT REFERENCES ON TABLE public."support_messages" TO "anon";
GRANT SELECT ON TABLE public."support_messages" TO "anon";
GRANT TRIGGER ON TABLE public."support_messages" TO "anon";
GRANT TRUNCATE ON TABLE public."support_messages" TO "anon";
GRANT UPDATE ON TABLE public."support_messages" TO "anon";
GRANT DELETE ON TABLE public."support_messages" TO "authenticated";
GRANT INSERT ON TABLE public."support_messages" TO "authenticated";
GRANT MAINTAIN ON TABLE public."support_messages" TO "authenticated";
GRANT REFERENCES ON TABLE public."support_messages" TO "authenticated";
GRANT SELECT ON TABLE public."support_messages" TO "authenticated";
GRANT TRIGGER ON TABLE public."support_messages" TO "authenticated";
GRANT TRUNCATE ON TABLE public."support_messages" TO "authenticated";
GRANT UPDATE ON TABLE public."support_messages" TO "authenticated";
GRANT DELETE ON TABLE public."support_messages" TO "service_role";
GRANT INSERT ON TABLE public."support_messages" TO "service_role";
GRANT MAINTAIN ON TABLE public."support_messages" TO "service_role";
GRANT REFERENCES ON TABLE public."support_messages" TO "service_role";
GRANT SELECT ON TABLE public."support_messages" TO "service_role";
GRANT TRIGGER ON TABLE public."support_messages" TO "service_role";
GRANT TRUNCATE ON TABLE public."support_messages" TO "service_role";
GRANT UPDATE ON TABLE public."support_messages" TO "service_role";
GRANT SELECT ON SEQUENCE public."ticket_number_seq" TO "anon";
GRANT UPDATE ON SEQUENCE public."ticket_number_seq" TO "anon";
GRANT USAGE ON SEQUENCE public."ticket_number_seq" TO "anon";
GRANT SELECT ON SEQUENCE public."ticket_number_seq" TO "authenticated";
GRANT UPDATE ON SEQUENCE public."ticket_number_seq" TO "authenticated";
GRANT USAGE ON SEQUENCE public."ticket_number_seq" TO "authenticated";
GRANT SELECT ON SEQUENCE public."ticket_number_seq" TO "service_role";
GRANT UPDATE ON SEQUENCE public."ticket_number_seq" TO "service_role";
GRANT USAGE ON SEQUENCE public."ticket_number_seq" TO "service_role";
GRANT DELETE ON TABLE public."ticket_scans" TO "anon";
GRANT INSERT ON TABLE public."ticket_scans" TO "anon";
GRANT MAINTAIN ON TABLE public."ticket_scans" TO "anon";
GRANT REFERENCES ON TABLE public."ticket_scans" TO "anon";
GRANT SELECT ON TABLE public."ticket_scans" TO "anon";
GRANT TRIGGER ON TABLE public."ticket_scans" TO "anon";
GRANT TRUNCATE ON TABLE public."ticket_scans" TO "anon";
GRANT UPDATE ON TABLE public."ticket_scans" TO "anon";
GRANT DELETE ON TABLE public."ticket_scans" TO "authenticated";
GRANT INSERT ON TABLE public."ticket_scans" TO "authenticated";
GRANT MAINTAIN ON TABLE public."ticket_scans" TO "authenticated";
GRANT REFERENCES ON TABLE public."ticket_scans" TO "authenticated";
GRANT SELECT ON TABLE public."ticket_scans" TO "authenticated";
GRANT TRIGGER ON TABLE public."ticket_scans" TO "authenticated";
GRANT TRUNCATE ON TABLE public."ticket_scans" TO "authenticated";
GRANT UPDATE ON TABLE public."ticket_scans" TO "authenticated";
GRANT DELETE ON TABLE public."ticket_scans" TO "service_role";
GRANT INSERT ON TABLE public."ticket_scans" TO "service_role";
GRANT MAINTAIN ON TABLE public."ticket_scans" TO "service_role";
GRANT REFERENCES ON TABLE public."ticket_scans" TO "service_role";
GRANT SELECT ON TABLE public."ticket_scans" TO "service_role";
GRANT TRIGGER ON TABLE public."ticket_scans" TO "service_role";
GRANT TRUNCATE ON TABLE public."ticket_scans" TO "service_role";
GRANT UPDATE ON TABLE public."ticket_scans" TO "service_role";
GRANT DELETE ON TABLE public."ticket_types" TO "anon";
GRANT INSERT ON TABLE public."ticket_types" TO "anon";
GRANT MAINTAIN ON TABLE public."ticket_types" TO "anon";
GRANT REFERENCES ON TABLE public."ticket_types" TO "anon";
GRANT SELECT ON TABLE public."ticket_types" TO "anon";
GRANT TRIGGER ON TABLE public."ticket_types" TO "anon";
GRANT TRUNCATE ON TABLE public."ticket_types" TO "anon";
GRANT UPDATE ON TABLE public."ticket_types" TO "anon";
GRANT DELETE ON TABLE public."ticket_types" TO "authenticated";
GRANT INSERT ON TABLE public."ticket_types" TO "authenticated";
GRANT MAINTAIN ON TABLE public."ticket_types" TO "authenticated";
GRANT REFERENCES ON TABLE public."ticket_types" TO "authenticated";
GRANT SELECT ON TABLE public."ticket_types" TO "authenticated";
GRANT TRIGGER ON TABLE public."ticket_types" TO "authenticated";
GRANT TRUNCATE ON TABLE public."ticket_types" TO "authenticated";
GRANT UPDATE ON TABLE public."ticket_types" TO "authenticated";
GRANT DELETE ON TABLE public."ticket_types" TO "service_role";
GRANT INSERT ON TABLE public."ticket_types" TO "service_role";
GRANT MAINTAIN ON TABLE public."ticket_types" TO "service_role";
GRANT REFERENCES ON TABLE public."ticket_types" TO "service_role";
GRANT SELECT ON TABLE public."ticket_types" TO "service_role";
GRANT TRIGGER ON TABLE public."ticket_types" TO "service_role";
GRANT TRUNCATE ON TABLE public."ticket_types" TO "service_role";
GRANT UPDATE ON TABLE public."ticket_types" TO "service_role";
GRANT DELETE ON TABLE public."tickets" TO "anon";
GRANT INSERT ON TABLE public."tickets" TO "anon";
GRANT MAINTAIN ON TABLE public."tickets" TO "anon";
GRANT REFERENCES ON TABLE public."tickets" TO "anon";
GRANT SELECT ON TABLE public."tickets" TO "anon";
GRANT TRIGGER ON TABLE public."tickets" TO "anon";
GRANT TRUNCATE ON TABLE public."tickets" TO "anon";
GRANT UPDATE ON TABLE public."tickets" TO "anon";
GRANT DELETE ON TABLE public."tickets" TO "authenticated";
GRANT INSERT ON TABLE public."tickets" TO "authenticated";
GRANT MAINTAIN ON TABLE public."tickets" TO "authenticated";
GRANT REFERENCES ON TABLE public."tickets" TO "authenticated";
GRANT SELECT ON TABLE public."tickets" TO "authenticated";
GRANT TRIGGER ON TABLE public."tickets" TO "authenticated";
GRANT TRUNCATE ON TABLE public."tickets" TO "authenticated";
GRANT UPDATE ON TABLE public."tickets" TO "authenticated";
GRANT DELETE ON TABLE public."tickets" TO "service_role";
GRANT INSERT ON TABLE public."tickets" TO "service_role";
GRANT MAINTAIN ON TABLE public."tickets" TO "service_role";
GRANT REFERENCES ON TABLE public."tickets" TO "service_role";
GRANT SELECT ON TABLE public."tickets" TO "service_role";
GRANT TRIGGER ON TABLE public."tickets" TO "service_role";
GRANT TRUNCATE ON TABLE public."tickets" TO "service_role";
GRANT UPDATE ON TABLE public."tickets" TO "service_role";
GRANT SELECT ("id") ON public."profiles" TO "authenticated";
GRANT SELECT ("id") ON public."profiles" TO "anon";
GRANT SELECT ("name") ON public."profiles" TO "authenticated";
GRANT SELECT ("name") ON public."profiles" TO "anon";
GRANT SELECT ("avatar_url") ON public."profiles" TO "authenticated";
GRANT SELECT ("avatar_url") ON public."profiles" TO "anon";
GRANT SELECT ("role") ON public."profiles" TO "authenticated";
GRANT SELECT ("is_active") ON public."profiles" TO "authenticated";
GRANT SELECT ("created_at") ON public."profiles" TO "authenticated";
GRANT SELECT ("updated_at") ON public."profiles" TO "authenticated";
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO anon,authenticated,service_role;
INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ('00000000-0000-4000-8000-000000000001','owner@example.invalid','{"name":"Synthetic owner","role":"organizer"}'),('00000000-0000-4000-8000-000000000002','buyer@example.invalid','{"name":"Synthetic buyer"}');
INSERT INTO public.organizers(user_id,name,is_approved) VALUES('00000000-0000-4000-8000-000000000001','Synthetic organizer',true);
