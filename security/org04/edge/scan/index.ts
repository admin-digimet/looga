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
  const path = url.pathname.replace("/scan", "");

  try {
    if(path==='/sync'||path.endsWith('/tickets')) return respond({error:'Mode hors ligne suspendu'},410)
    if(path==='/validate'||/^\/events\/[^/]+\/(scans|attendees)$/.test(path)){
      const {user,error}=await getAuthUser(req)
      if(error||!user)return respond({error:'Session requise'},401)
      const client=getSupabaseClient(req.headers.get('Authorization'))
      const {data:actor}=await client.from('staff_accounts').select('id').eq('user_id',user.id).eq('is_active',true).single()
      if(!actor)return respond({error:'Accès refusé'},403)
      if(path==='/validate'&&req.method==='POST'){
        const {eventId,qrValue,requestId,binding,version}=await req.json()
        if(!eventId||!qrValue||!requestId||!binding||!Number.isSafeInteger(version))return respond({error:'Mise à jour de Scan requise'},409)
        const result=await client.rpc('scan_online',{p_binding:binding,p_version:version,p_event:eventId,p_request:requestId,p_qr:qrValue})
        return result.error?respond({error:'Admission non confirmée'},403):respond(result.data)
      }
      if(path!=='/validate'&&req.method==='GET'){
        const result=await client.rpc('scan_list',{p_staff:actor.id,p_event:path.split('/')[2],p_history:path.endsWith('/scans'),p_search:url.searchParams.get('search')||''})
        return result.error?respond({error:'Accès refusé'},403):respond(result.data)
      }
      return respond({error:'Méthode refusée'},405)
    }
    if (req.method === "GET" && path === "/events") {
      const { user, error: authError } = await getAuthUser(req);
      if (authError) return respond({ error: authError }, 401);

      const admin = getAdminClient();

      // Trouve l'organisateur (staff ou organisateur lui-même)
      let organizerId: string | null = null;

      const { data: staffAccount } = await admin
        .from("staff_accounts")
        .select("organizer_id")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .single();

      if (staffAccount) {
        organizerId = staffAccount.organizer_id;
      } else {
        const { data: organizer } = await admin
          .from("organizers")
          .select("id")
          .eq("user_id", user.id)
          .single();

        if (organizer) organizerId = organizer.id;
      }

      if (!organizerId) {
        return respond({ error: "Accès réservé au staff ou organisateur" }, 403);
      }

      const { data: events, error } = await admin
        .from("events")
        .select(`
          id, title, event_date, event_time, start_at, end_at, timezone,
          location_name, image_url, status
        `)
        .eq("organizer_id", organizerId)
        .in("status", ["published"])
        .or(`end_at.gt.${new Date().toISOString()},and(end_at.is.null,event_date.gte.${new Date().toISOString().slice(0,10)})`)
        .order("start_at", { ascending: true, nullsFirst: false }).order("event_date", { ascending: true }).order("event_time", { ascending: true }).order("id", { ascending: true });

      if (error) return respond({error:"Lecture indisponible"},503);

      // Pour chaque événement, ajoute les stats de scan
      const client=getSupabaseClient(req.headers.get("Authorization"));
      const permitted=await Promise.all((events||[]).map(async (event:any)=>{const {data,error}=await client.rpc("df07_can_scan_event",{p_event_id:event.id});return !error&&data===true?event:null;}));
      const eventsWithStats = await Promise.all(
        permitted.filter(Boolean).map(async (event: any) => {
          const { count: totalTickets } = await admin
            .from("tickets")
            .select("*", { count: "exact", head: true })
            .eq("event_id", event.id)
            .eq("status", "valid");

          const { count: checkedIn } = await admin
            .from("ticket_scans")
            .select("*", { count: "exact", head: true })
            .eq("event_id", event.id)
            .eq("status", "valid");

          return {
            ...event,
            tickets_sold: totalTickets ?? 0,
            checked_in: checkedIn ?? 0,
          };
        })
      );

      return respond(eventsWithStats);
    }

    return respond({error:'Route inconnue'},404)
  }catch{return respond({error:'Contrôle indisponible'},503)}
})
