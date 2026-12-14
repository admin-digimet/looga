import { createCheckoutCoordinator, freeCoordinator } from '../../../packages/event-time/payment-attempt';
import axios from 'axios';
import { apiClient } from '@/lib/api/client';
import { API_BASE_URL, ENDPOINTS, SITE_URL, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants';
import { useAuthStore } from '@/lib/store/authStore';
import type { Ticket } from '@/types';

/** Erreur 401 standardisée → la modale la traite comme « session expirée ». */
function sessionExpiredError(): Error {
  const e = new Error('SESSION_EXPIRED') as Error & { response?: { status: number } };
  e.response = { status: 401 };
  return e;
}

export interface InitPaymentPayload {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
}

export interface InitPaymentResult {
  checkoutUrl: string;
  reference: string;
}

interface RawPaymentInitResponse {
  checkoutUrl?: string;
  checkout_url?: string;
  payment_url?: string;
  reference?: string;
  ticketId?: string;
  message?: string;
  error?: string;
}

function pickCheckoutUrl(raw: RawPaymentInitResponse): string {
  return raw.checkoutUrl ?? raw.checkout_url ?? raw.payment_url ?? '';
}

const coordinateCheckout=createCheckoutCoordinator({get:async key=>localStorage.getItem(key),set:async(key,value)=>{localStorage.setItem(key,value);}},()=>globalThis.crypto.randomUUID());
const coordinateFree=freeCoordinator({get:async key=>localStorage.getItem(key),set:async(key,value)=>{localStorage.setItem(key,value);}},()=>globalThis.crypto.randomUUID());

export async function initPayment(payload: InitPaymentPayload): Promise<InitPaymentResult> {
 const auth=useAuthStore.getState();const userId=auth.user?.id;
 if(!auth.isAuthenticated||!userId)throw sessionExpiredError();
 const isCurrent=()=>{const state=useAuthStore.getState();return state.isAuthenticated&&state.user?.id===userId;};
 return coordinateCheckout({environment:API_BASE_URL,userId,...payload},{
  isCurrent,
  status:async reference=>{const {data}=await apiClient.get<{status?:string}>(ENDPOINTS.paymentStatus(encodeURIComponent(reference)));return data.status??null;},
  recover:async reservationId=>{
   const {data}=await apiClient.get<{status:string;reference?:string|null;checkoutUrl?:string|null}>('/payment/reservation/'+encodeURIComponent(reservationId));
   return data;
  },
  send:async reservationId=>{
   if(!isCurrent())throw new Error('SESSION_EXPIRED');
   const body={...payload,reservationId,successUrl:`${SITE_URL}/payment/success`,errorUrl:`${SITE_URL}/payment/error`};
   const {data}=await apiClient.post<RawPaymentInitResponse>(ENDPOINTS.paymentInit,body);
   const checkoutUrl=pickCheckoutUrl(data),reference=data.reference??'';
   if(!checkoutUrl||!reference)throw new Error(data.error??data.message??'Réponse de paiement invalide');
   return {checkoutUrl,reference};
  },
 });
}

export interface InitFreeTicketResult {
  ticketId: string;
  ticketNumber: string;
  qrCode: string;
}

interface RawFreeTicketRpcRow {
  out_ticket_id?: string;
  out_ticket_number?: string;
  out_qr_code?: string;
}

export async function initFreeTicket(payload: InitPaymentPayload): Promise<InitFreeTicketResult> {
  const id=useAuthStore.getState().user?.id
  if(!id)throw Error('SESSION_EXPIRED')
  return coordinateFree({environment:API_BASE_URL,userId:id,...payload},
    ()=>useAuthStore.getState().user?.id===id&&useAuthStore.getState().isAuthenticated,
    intent=>issueFree(payload,intent))
}
async function issueFree(payload:InitPaymentPayload,intent:string):Promise<InitFreeTicketResult>{
  // Token rafraîchi en silence si l'access token a expiré. null = session morte.
  const token = await useAuthStore.getState().getFreshToken();
  if (!token) throw sessionExpiredError();
  const url = `${SUPABASE_URL}/rest/v1/rpc/free_once`;

  const { data } = await axios.post<RawFreeTicketRpcRow[] | RawFreeTicketRpcRow>(
    url,
    {
      p_event_id: payload.eventId,
      p_ticket_type_id: payload.ticketTypeId,
      p_quantity: payload.quantity, p_intent:intent,
    },
    {
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
    },
  );

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.out_ticket_id) {
    throw new Error('Réponse de création de ticket gratuit invalide');
  }

  return {
    ticketId: row.out_ticket_id,
    ticketNumber: row.out_ticket_number ?? '',
    qrCode: row.out_qr_code ?? '',
  };
}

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
  };
  ticket_type?: { name?: string };
}

function rowToTicket(row: RawTicketRow): Ticket {
  return {
    id: row.id,
    ticketNumber: row.ticket_number ?? '',
    eventId: row.event_id ?? '',
    eventName: row.event?.name ?? row.event?.title ?? '',
    eventDate: row.event?.event_date ?? '',
    eventTime: row.event?.event_time ?? '',
    eventStartAt: row.event?.start_at ?? null,
    eventEndAt: row.event?.end_at ?? null,
    eventTimezone: row.event?.timezone ?? null,
    eventLocation: row.event?.location_name ?? '',
    eventImage: row.event?.image_url ?? '',
    eventCategory: row.event?.category ?? '',
    ticketTypeName: row.ticket_type?.name ?? '',
    quantity: row.quantity ?? 1,
    totalPrice: row.total_price ?? 0,
    qrCode: row.qr_code ?? '',
    status: (row.status as Ticket['status']) ?? 'pending',
    purchasedAt: row.purchased_at ?? row.created_at ?? '',
  };
}

export interface PaymentStatusResult {
  status: string;
  checkoutUrl: string | null;
}

interface RawPaymentStatusResponse {
  status?: string;
  checkout_url?: string | null;
  payment_url?: string | null;
}

/**
 * Récupère l'état d'un paiement (et son checkout_url GeniusPay) à partir de
 * sa référence. Sert à reprendre un paiement en attente sans tout relancer.
 */
export async function getPaymentStatus(reference: string): Promise<PaymentStatusResult | null> {
  if (!reference) return null;
  try {
    const { data } = await apiClient.get<RawPaymentStatusResponse>(ENDPOINTS.paymentStatus(reference));
    return {
      status: data.status ?? 'pending',
      checkoutUrl: data.checkout_url ?? data.payment_url ?? null,
    };
  } catch {
    return null;
  }
}

export async function getTicketByReference(reference: string): Promise<Ticket | null> {
  if (!reference) return null;
  const token = await useAuthStore.getState().getFreshToken();
  const select = '*,event:events(*),ticket_type:ticket_types(name)';
  const url = `${SUPABASE_URL}/rest/v1/tickets?payment_ref=eq.${encodeURIComponent(reference)}&select=${encodeURIComponent(select)}&limit=1`;

  const { data } = await axios.get<RawTicketRow[]>(url, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`,
    },
  });

  if (!Array.isArray(data) || data.length === 0) return null;
  return rowToTicket(data[0]);
}
