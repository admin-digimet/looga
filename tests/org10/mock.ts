import type { CartItem, TicketSimulation } from '../../looga-webapp/lib/api/advanced-ticketing'
export const useRouter=()=>({push:(url:string)=>{(window as any).__navigation=url},refresh:()=>{}})
export const useAuthStore=()=>({isAuthenticated:true,user:{id:'synthetic'},logout:async()=>{}})
export const useInitFreeTicket=()=>({mutateAsync:async()=>({})})
export const useInitPayment=()=>({mutateAsync:async()=>({checkoutUrl:'/unused',reference:'synthetic'})})
export const cartKey=(id:string)=>'cart:'+id
export const resumeKey=(id:string)=>'resume:'+id
export async function quoteTickets(_id:string,items:CartItem[]) {
  const lines=items.map(i=>({...i,unitPrice:i.id==='paid'?10000:0,buyerFee:i.id==='paid'?200*i.quantity:0,commission:i.id==='paid'?800*i.quantity:0}))
  const base=lines.reduce((n,l)=>n+l.unitPrice*l.quantity,0),buyerFee=lines.reduce((n,l)=>n+l.buyerFee,0)
  return {lines,count:items.reduce((n,i)=>n+i.quantity,0),base,buyerFee,commission:base*.08,organizerNet:base*.92,total:base+buyerFee,loogaGross:base*.1}
}
const holds=new Map<string,TicketSimulation>()
export async function startTicketHold(id:string,items:CartItem[],intent:string):Promise<TicketSimulation>{
  const result:TicketSimulation={reservation_id:intent,serverNow:new Date().toISOString(),expiresAt:new Date(Date.now()+600000).toISOString(),
    state:'active',quote:await quoteTickets(id,items)}
  holds.set(intent,result);return result
}
export async function finishTicketHold(intent:string,state:'active'|'confirmed_sim'|'failed'|'cancelled'){
  const hold=holds.get(intent);if(!hold)throw Error('Réservation inconnue')
  const result={...hold,state};holds.set(intent,result);return result
}
export const confirmFreeHold=async()=>({reservation_id:'synthetic',ticket_ids:['synthetic']})
export const reserveFreeTickets=confirmFreeHold
export const createClient=()=>({rpc:async(_name:string,p:any)=>({data:{id:p.p_id??'synthetic-occurrence',starts_at:p.p_start,
  ends_at:p.p_end,capacity:p.p_capacity,state:p.p_state,version:new Date().toISOString()},error:null})})
