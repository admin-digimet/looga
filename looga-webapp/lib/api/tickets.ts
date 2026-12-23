import axios from 'axios';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants';
import { useAuthStore } from '@/lib/store/authStore';
import type { Ticket } from '@/types';

interface RawTicketRow {
  id: string;
  ticket_number?: string;
  event_id?: string;
  quantity?: number;
  total_price?: number;
  qr_code?: string;
  status?: string;
  payment_ref?: string;
  purchased_at?: string;
  created_at?: string;
  event?: {
    title?: string;
    name?: string;
    event_date?: string;
    event_time?: string;
    start_at?: string | null;
    end_at?: string | null;
    timezone?: string | null;
    location_name?: string;
    image_url?: string;
    category?: string;
  } | null;
  ticket_type?: { name?: string } | null;
  org10?: {reservationId?:string|null;rights?:Ticket['rights']};
}

function transformTicket(raw: RawTicketRow): Ticket {
  return {
    id: raw.id,
    ticketNumber: raw.ticket_number ?? '',
    eventId: raw.event_id ?? '',
    eventName: raw.event?.title ?? raw.event?.name ?? '',
    eventDate: raw.event?.event_date ?? '',
    eventTime: raw.event?.event_time ?? '',
    eventStartAt: raw.event?.start_at ?? null,
    eventEndAt: raw.event?.end_at ?? null,
    eventTimezone: raw.event?.timezone ?? null,
    eventLocation: raw.event?.location_name ?? '',
    eventImage: raw.event?.image_url ?? '',
    eventCategory: raw.event?.category ?? '',
    ticketTypeName: raw.ticket_type?.name ?? '',
    quantity: raw.quantity ?? 1,
    totalPrice: raw.total_price ?? 0,
    qrCode: raw.qr_code ?? '',
    status: (raw.status as Ticket['status']) ?? 'pending',
    purchasedAt: raw.purchased_at ?? raw.created_at ?? '',
    paymentRef: raw.payment_ref ?? '',
    reservationId: raw.org10?.reservationId??null,
    rights: raw.org10?.rights??null,
  };
}

async function authHeaders() {
  // Refresh silencieux si l'access token a expiré (sinon 401 sur des listes
  // alors que la session est encore récupérable via le refresh token).
  const token = await useAuthStore.getState().getFreshToken();
  return {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`,
  };
}

const TICKETS_SELECT =
  '*,event:events(id,title,event_date,event_time,start_at,end_at,timezone,location_name,image_url,category),ticket_type:ticket_types(name)';

async function hydrateTicketDetails(rows:RawTicketRow[]):Promise<RawTicketRow[]> {
  if(!rows.length)return rows;
  const details:Record<string,RawTicketRow['org10']>={};
  const headers=await authHeaders();
  for(let i=0;i<rows.length;i+=500) {
    const res=await fetch(`${SUPABASE_URL}/rest/v1/rpc/org10_my_ticket_details`,{method:'POST',cache:'no-store',
      headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({p_tickets:rows.slice(i,i+500).map(t=>t.id)})});
    if(!res.ok) {
      const error=await res.json().catch(()=>null);
      if(res.status===404&&error?.code==='PGRST202')return rows;
      throw new Error('Impossible de vérifier les détails de la réservation.');
    }
    Object.assign(details,await res.json());
  }
  return rows.map(t=>({...t,org10:details[t.id]}));
}

export async function getTickets(): Promise<Ticket[]> {
  const url = `${SUPABASE_URL}/rest/v1/tickets?select=${encodeURIComponent(TICKETS_SELECT)}&order=created_at.desc`;
  const { data } = await axios.get<RawTicketRow[]>(url, { headers: await authHeaders() });
  return Array.isArray(data) ? (await hydrateTicketDetails(data)).map(transformTicket) : [];
}

export async function getTicketById(id: string): Promise<Ticket | null> {
  const url = `${SUPABASE_URL}/rest/v1/tickets?id=eq.${encodeURIComponent(id)}&select=${encodeURIComponent(TICKETS_SELECT)}&limit=1`;
  const { data } = await axios.get<RawTicketRow[]>(url, { headers: await authHeaders() });
  if (!Array.isArray(data) || data.length === 0) return null;
  return transformTicket((await hydrateTicketDetails(data))[0]);
}
