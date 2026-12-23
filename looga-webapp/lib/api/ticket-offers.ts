import type { TicketOffer } from '../../../packages/event-ticketing'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants'

export type PublicOffer = TicketOffer & { managed: boolean; orderLimit: number; advantages?: string | null; days?:string[]; occurrenceId?:string|null }
type NextOccurrence = {id:string;startsAt:string;endsAt:string;salesOpen:boolean}

export async function hydrateTicketOffers(rows: any[]): Promise<any[]> {
  if (!rows.length) return rows
  const ids = [...new Set<string>(rows.map(r=>r.id).filter(Boolean))]
  const offers: Record<string,PublicOffer[]> = {}
  for (let i=0;i<ids.length;i+=100) {
    const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/org10_public_offers',{
      method:'POST',cache:'no-store',
      headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({p_event_ids:ids.slice(i,i+100)}),
    })
    if (!res.ok) {
      const error=await res.json().catch(()=>null)
      // A database without the additive migration still serves its legacy tickets.
      if (res.status===404 && error?.code==='PGRST202') return rows
      throw new Error('La disponibilité des billets ne peut pas être vérifiée.')
    }
    Object.assign(offers,await res.json())
  }
  const recurring=ids.filter(id=>(offers[id]??[]).some(o=>o.config.access==='occurrence'))
  const next:Record<string,NextOccurrence>={}
  for(let i=0;i<recurring.length;i+=100) {
    const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/org10_next_occurrences',{
      method:'POST',cache:'no-store',headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({p_events:recurring.slice(i,i+100)}),
    })
    if(!res.ok) {
      const error=await res.json().catch(()=>null)
      if(res.status===404&&error?.code==='PGRST202')break
      throw new Error('Les prochaines occurrences ne peuvent pas être vérifiées.')
    }
    Object.assign(next,await res.json())
  }
  return rows.map(row=>({...row,__ticketOffers:offers[row.id]??[],__nextOccurrence:next[row.id]??null}))
}
