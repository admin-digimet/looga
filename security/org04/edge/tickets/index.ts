import { corsHeaders } from "../_shared/cors.ts";
import {
  getAdminClient,
  getSupabaseClient,
  getAuthUser,
  respond,
} from "../_shared/auth.ts";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const path = url.pathname.replace("/tickets", "");

  try {
    // ── GET /tickets ──────────────────────────────────────────────
    // Mes billets (utilisateur connecté)
    if (req.method === "GET" && path === "") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const admin = getAdminClient();

      const { data, error } = await admin
        .from("tickets")
        .select(`
          *,
          events (
            id, title, event_date, event_time, start_at, end_at, timezone,
            location_name, image_url, status
          ),
          ticket_types (id, name, advantages)
        `)
        .eq("user_id", user.id)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false });

      if (error) return respond({ error: "Opération refusée" }, 400);
      return respond(data);
    }

    // ── GET /tickets/:id ──────────────────────────────────────────
    // Détail d'un billet (avec QR code)
    if (req.method === "GET" && path.match(/^\/[a-zA-Z0-9-]+$/) && !path.includes("purchase") && !path.includes("favorites")) {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const ticketId = path.replace("/", "");
      const admin = getAdminClient();

      const { data: ticket, error } = await admin
        .from("tickets")
        .select(`
          *,
          events (
            id, title, event_date, event_time, start_at, end_at, timezone,
            location_name, image_url, latitude, longitude
          ),
          ticket_types (id, name, price, advantages)
        `)
        .eq("id", ticketId)
        .eq("user_id", user.id)
        .single();

      if (error || !ticket) {
        return respond({ error: "Billet introuvable" }, 404);
      }

      return respond(ticket);
    }

    // ── POST /tickets/purchase ────────────────────────────────────
    // Achat d'un billet (sans paiement pour l'instant)
    if (req.method === "POST" && path === "/purchase") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const body = await req.json();
      const { eventId, ticketTypeId, quantity = 1 } = body;

      if (!eventId || !ticketTypeId) {
        return respond({ error: "eventId et ticketTypeId sont requis" }, 422);
      }

      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
        return respond({ error: "Quantité invalide (1 à 10)" }, 422);
      }

      const admin = getAdminClient();

      const client=getSupabaseClient(req.headers.get("Authorization"))
      const args={p_event_id:eventId,p_ticket_type_id:ticketTypeId,p_quantity:quantity}
      const {data:issued,error:issueError}=body.intentId===undefined
        ? await client.rpc("create_free_ticket",args)
        : await client.rpc("free_once",{...args,p_intent:body.intentId})
      if(issueError) return respond({error:"Réservation refusée"},409);
      const row=Array.isArray(issued)?issued[0]:issued;
      if(!row?.out_ticket_id) return respond({error:"Réservation indisponible"},500);
      const newTicket={id:row.out_ticket_id};

      // Retourne le billet complet
      const { data: fullTicket } = await admin
        .from("tickets")
        .select(`
          *,
          events (id, title, event_date, event_time, start_at, end_at, timezone, location_name, image_url),
          ticket_types (id, name, price, advantages)
        `)
        .eq("user_id",user.id).eq("id", newTicket.id)
        .single();

      return respond(fullTicket, 201);
    }

    // ── GET /tickets/favorites ────────────────────────────────────
    // Mes événements favoris
    if (req.method === "GET" && path === "/favorites") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const admin = getAdminClient();

      const { data, error } = await admin
        .from("favorites")
        .select(`
          id,
          created_at,
          events (
            id, title, event_date, event_time, start_at, end_at, timezone,
            location_name, image_url, category,
            min_price, is_sold_out,
            organizers (id, name)
          )
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) return respond({ error: "Opération refusée" }, 400);
      return respond(data);
    }

    // ── POST /tickets/favorites ───────────────────────────────────
    // Ajouter / retirer un événement des favoris (toggle)
    if (req.method === "POST" && path === "/favorites") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const { eventId } = await req.json();
      if (!eventId) return respond({ error: "eventId est requis" }, 422);

      const admin = getAdminClient();

      // Vérifie si déjà en favori
      const { data: existing } = await admin
        .from("favorites")
        .select("id")
        .eq("user_id", user.id)
        .eq("event_id", eventId)
        .single();

      if (existing) {
        // Déjà en favori → on retire
        await admin
          .from("favorites")
          .delete()
          .eq("id", existing.id);

        return respond({ favorited: false, message: "Retiré des favoris" });
      } else {
        // Pas en favori → on ajoute
        await admin
          .from("favorites")
          .insert({ user_id: user.id, event_id: eventId });

        return respond({ favorited: true, message: "Ajouté aux favoris" });
      }
    }

    // ── GET /tickets/notifications ────────────────────────────────
    // Mes notifications
    if (req.method === "GET" && path === "/notifications") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const admin = getAdminClient();

      const { data, error } = await admin
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);

      if (error) return respond({ error: "Opération refusée" }, 400);
      return respond(data);
    }

    // ── PATCH /tickets/notifications/:id/read ─────────────────────
    // Marquer une notification comme lue
    if (req.method === "PATCH" && path.includes("/notifications/") && path.includes("/read")) {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const notifId = path.split("/notifications/")[1].replace("/read", "");
      const admin = getAdminClient();

      await admin
        .from("notifications")
        .update({ is_read: true })
        .eq("id", notifId)
        .eq("user_id", user.id);

      return respond({ message: "Notification marquée comme lue" });
    }

    return respond({ error: "Route introuvable" }, 404);

  } catch (err) {
    console.error(err);
    return respond({ error: "Erreur serveur interne" }, 500);
  }
});