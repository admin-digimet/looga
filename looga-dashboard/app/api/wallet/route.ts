import { authorizeFinancial, financialFailure } from '@/lib/financial-server'
import { reply } from '@/lib/team-server'
import { createAdminClient } from '@/lib/supabase/server'
import { buildLiveReadPayload } from '@/lib/wallet/live-mvp'

export const dynamic = 'force-dynamic'
const unavailable=()=>reply({error:'Informations financières indisponibles.'},503)

/** Read-only legacy snapshot: no account creation, no insert/update, no provider calls.
 * Reject truncated results instead of silently deriving a balance from partial data.
 */
export async function GET() {
  try {
    const {db,actor}=await authorizeFinancial('financial.read')
    const {profile,org:organizer}=actor
    const user={id:actor.uid}
    if(profile?.role!=='organizer'||!profile.is_active)return reply({error:'Accès restreint.'},403)
    const admin=createAdminClient()
    const signal=AbortSignal.timeout(10000)
    const events=await admin.from('events').select('id',{count:'exact'}).eq('organizer_id',organizer.id).abortSignal(signal)
    if(events.error||!Array.isArray(events.data)||events.count!==events.data.length)return unavailable()
    const ids=events.data.map(e=>e.id)
    if(new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!id))return unavailable()
    const requests=await admin.from('payout_requests')
      .select('id,amount,method,phone_number,bank_details,status,reviewed_at,paid_at,created_at',{count:'exact'})
      .eq('organizer_id',organizer.id).order('created_at',{ascending:false}).abortSignal(signal)
    if(requests.error||!Array.isArray(requests.data)||requests.count!==requests.data.length)return unavailable()
    let tickets:unknown[]=[]
    if(ids.length){
      const result=await admin.from('tickets').select('total_price',{count:'exact'}).in('event_id',ids).in('status',['valid','used']).abortSignal(signal)
      if(result.error||!Array.isArray(result.data)||result.count!==result.data.length)return unavailable()
      tickets=result.data
    }
    const payload=buildLiveReadPayload(tickets,requests.data)
    if(!payload || new Set(payload.requests.map(r=>r.id)).size!==payload.requests.length
      || payload.requests.some(r=>r.amount<=0))return unavailable()
    const {paid_out,locked,revenue_total}=payload.balance
    if(paid_out>revenue_total || locked>revenue_total-paid_out)return unavailable()
    // Check visibility and ownership again before returning a privileged snapshot.
    const scope=await db.from('organizers').select('id,is_suspended').eq('user_id',user.id)
      .eq('id',organizer.id).abortSignal(signal).maybeSingle()
    if(scope.error)return unavailable()
    if(scope.data?.id!==organizer.id||scope.data.is_suspended!==false)return reply({error:'Accès restreint.'},403)
    const current=await authorizeFinancial('financial.read')
    if(current.actor.uid!==user.id||current.actor.org.id!==organizer.id)return reply({error:'Accès restreint.'},403)
    return reply(payload)
  }catch(error){
    return financialFailure(error)
  }
}
