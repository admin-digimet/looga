import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants'
import { useAuthStore } from '@/lib/store/authStore'

export type CartItem = { id: string; quantity: number }
export type TicketQuote = {
  lines: {id:string;quantity:number;unitPrice:number;buyerFee:number;commission:number}[]
  count:number; base:number; buyerFee:number; commission:number; organizerNet:number; total:number; loogaGross:number
}
export type TicketSimulation = {
  reservation_id:string
  expiresAt:string
  serverNow:string
  state:'active'|'confirmed_sim'|'failed'|'cancelled'|'expired'|'consumed'
  quote:TicketQuote
}
async function rpc<T>(name:string,body:unknown,authenticated=false):Promise<T> {
  const token=authenticated?await useAuthStore.getState().getFreshToken():SUPABASE_ANON_KEY
  if(!token)throw Object.assign(new Error('Session expirée.'),{status:401})
  const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/'+name,{
    method:'POST',cache:'no-store',
    headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify(body),
  })
  const data=await res.json().catch(()=>null)
  if(!res.ok)throw Object.assign(new Error(res.status===401?'Session expirée.':'Réservation indisponible. Vérifie les billets et réessaie.'),{status:res.status,code:data?.code})
  return data as T
}
export const quoteTickets=(eventId:string,items:CartItem[])=>rpc<TicketQuote>('org10_quote',{p_event_id:eventId,p_items:items})
export const reserveFreeTickets=(eventId:string,items:CartItem[],intent:string)=>rpc<{reservation_id:string;ticket_ids:string[]}>(
  'org10_free_order',{p_event_id:eventId,p_items:items,p_intent:intent,p_accepted:true},true)
export const startTicketHold=(eventId:string,items:CartItem[],intent:string)=>rpc<TicketSimulation>(
  'org10_start_hold',{p_event:eventId,p_items:items,p_intent:intent,p_accepted:true,p_occurrence:null},true)
export const finishTicketHold=(intent:string,outcome:'active'|'confirmed_sim'|'failed'|'cancelled')=>rpc<TicketSimulation>(
  'org10_finish_hold',{p_intent:intent,p_outcome:outcome},true)
export const confirmFreeHold=(intent:string)=>rpc<{reservation_id:string;ticket_ids:string[]}>(
  'org10_confirm_free_hold',{p_intent:intent},true)
export const cartKey=(id:string)=>'looga-ticket-cart:'+id
export const resumeKey=(id:string)=>'looga-ticket-resume:'+id
