import { uuid } from 'expo-modules-core'
import { supabase } from '@/lib/supabase/client'
import { useAuthStore } from '@/lib/store/authStore'
import type { Attendee, ScanRecord, ScanResult } from '@/types/scan'
import type { OfflineScanRecord } from '@/lib/offline/queue'

async function identity() {
  const staff=useAuthStore.getState().user?.id
  const { data, error }=await supabase.auth.getUser()
  if (error || !data.user || !staff) throw new Error('Session à renouveler')
  return staff
}
export async function binding(event:string,renew=false) {
  const staff=await identity()
  const {data,error}=await supabase.rpc('issue_scan_binding',{p_staff:staff,p_event:event})
  if(error||!data?.binding||staff!==useAuthStore.getState().user?.id)
    throw new Error('Contrôle non autorisé. Actualise ta session.')
  if(renew && Date.parse(data.until)-Date.now()<=6*60000){
    const refreshed=await supabase.auth.refreshSession()
    if(refreshed.error || !refreshed.data.user || staff!==useAuthStore.getState().user?.id)
      throw new Error('Reconnexion requise')
    const next=await supabase.rpc('renew_scan_binding',{p_staff:staff,p_event:event,p_binding:data.binding,p_version:data.version})
    if(next.error||next.data?.binding!==data.binding)throw new Error('Reconnexion requise')
    data.until=next.data.until
  }
  const {data:{user}}=await supabase.auth.getUser()
  if(!user||staff!==useAuthStore.getState().user?.id)throw new Error('Session indisponible')
  return {...data,staff,scope:JSON.stringify([process.env.EXPO_PUBLIC_SUPABASE_URL,
    user.id,staff,data.org,event,data.version,data.binding])}
}
async function verify(event:string,qr:string|null,id:string|null):Promise<ScanResult>{
  const b=await binding(event)
  const {data,error}=await supabase.rpc('scan_online',{p_request:uuid.v4(),p_binding:b.binding,p_version:b.version,p_event:event,p_qr:qr,p_ticket:id})
  if(error||b.staff!==useAuthStore.getState().user?.id||!['valid','already_used','invalid'].includes(data?.status))
    throw new Error('Admission non confirmée')
  return {status:data.status,ticketId:data.ticket_id,ticketNumber:data.ticket_number,attendeeName:data.attendee_name,
    ticketType:data.ticket_type,firstScanAt:data.first_scan_at,firstScannerName:data.first_scanner}
}
async function list<T>(event:string,history:boolean,search=''):Promise<T[]>{
  const staff=await identity()
  const {data,error}=await supabase.rpc('scan_list',{p_staff:staff,p_event:event,p_history:history,p_search:search})
  if(error||!Array.isArray(data)||staff!==useAuthStore.getState().user?.id) throw new Error('Accès indisponible')
  return data
}
export const scanApi={
  verify:(qr:string,event:string,_name?:string)=>verify(event,qr,null),
  verifyById:(id:string,event:string)=>verify(event,null,id),
  getHistory:(event:string)=>list<ScanRecord>(event,true),
  getAttendees:(event:string,search?:string)=>list<Attendee>(event,false,search),
  async syncOffline(_rows:OfflineScanRecord[]):Promise<void>{throw new Error('File en quarantaine')}
}
