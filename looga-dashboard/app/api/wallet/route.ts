import { NextResponse } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { buildLiveReadPayload } from '@/lib/wallet/live-mvp'

export const dynamic = 'force-dynamic'
const reply=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const unavailable=()=>reply({error:'Informations financières indisponibles.'},503)

/** Read-only legacy snapshot: no account creation, no insert/update, no provider calls.
 * Reject truncated results instead of silently deriving a balance from partial data.
 */
export async function GET() {
  try {
    const supabase=await createClient()
    const {data:{user},error:authError}=await supabase.auth.getUser()
    if(authError||!user)return reply({error:'Accès restreint.'},401)
    const {data:profile,error:profileError}=await supabase.from('profiles').select('role').eq('id',user.id).single()
    if(profileError||profile?.role!=='organizer')return reply({error:'Accès restreint.'},403)
    const admin=createAdminClient()
    const {data:organizer,error:orgError}=await admin.from('organizers').select('id').eq('user_id',user.id).single()
    if(orgError||!organizer?.id)return unavailable()
    const events=await admin.from('events').select('id',{count:'exact'}).eq('organizer_id',organizer.id)
    if(events.error||!Array.isArray(events.data)||events.count!==events.data.length)return unavailable()
    const ids=events.data.map(e=>e.id)
    if(ids.some(id=>typeof id!=='string'||!id))return unavailable()
    const requests=await admin.from('payout_requests')
      .select('id,amount,method,phone_number,bank_details,status,reviewed_at,paid_at,created_at',{count:'exact'})
      .eq('organizer_id',organizer.id).order('created_at',{ascending:false})
    if(requests.error||!Array.isArray(requests.data)||requests.count!==requests.data.length)return unavailable()
    let tickets:unknown[]=[]
    if(ids.length){
      const result=await admin.from('tickets').select('total_price',{count:'exact'}).in('event_id',ids).in('status',['valid','used'])
      if(result.error||!Array.isArray(result.data)||result.count!==result.data.length)return unavailable()
      tickets=result.data
    }
    const payload=buildLiveReadPayload(tickets,requests.data)
    return payload?reply(payload):unavailable()
  }catch{
    return unavailable()
  }
}
