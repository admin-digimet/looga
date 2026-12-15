import { createCheckoutCoordinator, freeCoordinator } from '../../../../packages/event-time/payment-attempt';
import { apiClient } from './client';
import { supabase } from '@/lib/supabase';
import { API_BASE_URL, ENDPOINTS } from '@/constants/api';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '@/lib/store/authStore';
import { uuid } from 'expo-modules-core';
import { LOOGA_WEBSITE_URL } from '@/constants/links';
import type { Ticket } from '@/types/ticket';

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

/**
 * Initialise un paiement Genius Pay via l'Edge Function Supabase /payment/init.
 * Retourne l'URL de checkout hostée Genius Pay vers laquelle ouvrir l'in-app browser.
 */
const coordinateCheckout=createCheckoutCoordinator({get:async key=>Platform.OS==='web'?localStorage.getItem(key):SecureStore.getItemAsync(key),set:async(key,value)=>{if(Platform.OS==='web')localStorage.setItem(key,value);else await SecureStore.setItemAsync(key,value);}},()=>uuid.v4());
const coordinateFree=freeCoordinator({get:async key=>Platform.OS==='web'?localStorage.getItem(key):SecureStore.getItemAsync(key),set:async(key,value)=>{if(Platform.OS==='web')localStorage.setItem(key,value);else await SecureStore.setItemAsync(key,value);}},()=>uuid.v4());

export async function initPayment(payload: InitPaymentPayload): Promise<InitPaymentResult> {
 const auth=useAuthStore.getState();const userId=auth.user?.id;
 if(!auth.isAuthenticated||!userId)throw new Error('SESSION_EXPIRED');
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
   const body={...payload,reservationId,successUrl:`${LOOGA_WEBSITE_URL}/payment/success`,errorUrl:`${LOOGA_WEBSITE_URL}/payment/error`};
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
  // fallback ancienne signature
  ticket_id?: string;
  ticket_number?: string;
  qr_code?: string;
}

/**
 * Création directe d'un ticket gratuit via RPC Postgres atomique.
 * Bypass Genius Pay (qui rejette les paiements < 200 XOF).
 */
export async function initFreeTicket(payload: InitPaymentPayload): Promise<InitFreeTicketResult> {
  const id=useAuthStore.getState().user?.id
  if(!id)throw Error('SESSION_EXPIRED')
  return coordinateFree({environment:API_BASE_URL,userId:id,...payload},
    ()=>useAuthStore.getState().user?.id===id&&useAuthStore.getState().isAuthenticated,
    intent=>issueFree(payload,intent))
}
async function issueFree(payload:InitPaymentPayload,intent:string):Promise<InitFreeTicketResult>{
  const { data, error } = await supabase.rpc('free_once', {
    p_event_id: payload.eventId,
    p_ticket_type_id: payload.ticketTypeId,
    p_quantity: payload.quantity, p_intent:intent,
  });

  if (error) {
    throw new Error('Émission non confirmée. Vérifie Mes billets avant de réessayer.');
  }

  const row: RawFreeTicketRpcRow = Array.isArray(data) ? data[0] : data;
  const ticketId = row?.out_ticket_id ?? row?.ticket_id ?? '';
  const ticketNumber = row?.out_ticket_number ?? row?.ticket_number ?? '';
  const qrCode = row?.out_qr_code ?? row?.qr_code ?? '';

  if (!ticketId) {
    throw new Error('Réponse de création de ticket gratuit invalide');
  }

  return { ticketId, ticketNumber, qrCode };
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
  events?: {
    title?: string;
    event_date?: string;
    event_time?: string;
    start_at?: string | null;
    end_at?: string | null;
    timezone?: string | null;
    location_name?: string;
    image_url?: string;
    category?: string;
  } | null;
  ticket_types?: { name?: string } | null;
}

function rowToTicket(row: RawTicketRow): Ticket {
  return {
    id: row.id,
    ticketNumber: row.ticket_number ?? '',
    eventId: row.event_id ?? '',
    eventName: row.events?.title ?? '',
    eventDate: row.events?.event_date ?? '',
    eventTime: row.events?.event_time ?? '',
    eventStartAt: row.events?.start_at ?? null,
    eventEndAt: row.events?.end_at ?? null,
    eventTimezone: row.events?.timezone ?? null,
    eventLocation: row.events?.location_name ?? '',
    eventImage: row.events?.image_url ?? '',
    eventCategory: row.events?.category ?? '',
    ticketTypeName: row.ticket_types?.name ?? '',
    quantity: row.quantity ?? 1,
    totalPrice: row.total_price ?? 0,
    qrCode: row.qr_code ?? '',
    status: (row.status as Ticket['status']) ?? 'pending',
    purchasedAt: row.purchased_at ?? row.created_at ?? '',
  };
}

/**
 * Lookup d'un ticket par sa référence de paiement Genius Pay.
 * Utilisé pour le polling après retour du checkout in-app browser.
 */
export async function getTicketByReference(reference: string): Promise<Ticket | null> {
  if (!reference) return null;

  const { data, error } = await supabase
    .from('tickets')
    .select(
      'id, ticket_number, event_id, quantity, total_price, qr_code, status, payment_ref, purchased_at, created_at, events:event_id (title, event_date, event_time, start_at, end_at, timezone, location_name, image_url, category), ticket_types:ticket_type_id (name)'
    )
    .eq('payment_ref', reference)
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;

  return rowToTicket(data as unknown as RawTicketRow);
}
