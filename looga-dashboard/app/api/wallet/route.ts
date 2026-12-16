import { authorizeFinancial, financialFailure } from '@/lib/financial-server'
import { reply } from '@/lib/team-server'
import { createAdminClient } from '@/lib/supabase/server'
import { bookings } from '@/lib/wallet/bookings'
import { createHash } from 'node:crypto'

export const dynamic='force-dynamic'

// Ordered, bounded reads. Never publish a truncated statement.
async function pages<T>(read:(offset:number)=>PromiseLike<{data:T[]|null;count:number|null;error:unknown}>){
 const rows:T[]=[]
 let total:number|null=null
 do{
 const result=await read(rows.length)
 if(result.error||!result.data||result.count===null||result.count>20000||
 (total!==null&&total!==result.count)||(!result.data.length&&result.count!==rows.length))throw Error('Incomplete')
 total=result.count
 rows.push(...result.data)
 }while(rows.length<total)
 if(rows.length!==total)throw Error('Incomplete')
 return rows
}
export async function GET(){
 try{
 const {db,actor}=await authorizeFinancial('financial.read')
 const {profile,org}=actor
 if(profile?.role!=='organizer'||!profile.is_active||org.is_suspended!==false)return reply({error:'Accès restreint.'},403)
 const claims=await db.auth.getClaims()
 const session=claims.data?.claims.session_id
 if(!session||claims.data?.claims.sub!==actor.uid)return reply({error:'Session expirée.'},401)
 const scope=createHash('sha256').update([actor.uid,org.id,session].join('/')).digest('hex')
 const signal=AbortSignal.timeout(12000)
 // Payment confirmation fields are server-only. Scope at the join AND verify every row.
 const server=createAdminClient()
 const [tickets,requests]=await Promise.all([
 pages(offset=>server.from('tickets').select('id,event_id,events!inner(organizer_id,title),quantity,total_price,status,payment_ref,reservation_id,payments(id,amount,status,confirmed_at,transaction_ref,genius_reference)',{count:'exact'}).eq('events.organizer_id',org.id).neq('total_price',0).order('id').range(offset,offset+499).abortSignal(signal)),
 pages(offset=>db.from('payout_requests').select('id,organizer_id,amount,method,phone_number,status,paid_at,created_at',{count:'exact'}).eq('organizer_id',org.id).order('created_at',{ascending:false}).order('id').range(offset,offset+499).abortSignal(signal))
 ])
 const payload=bookings(org.id,tickets as unknown as Parameters<typeof bookings>[1],requests)
 const current=await authorizeFinancial('financial.read')
 if(current.actor.uid!==actor.uid||current.actor.org.id!==org.id)return reply({error:'Accès restreint.'},403)
 return reply({...payload,uid:actor.uid,org:org.id,scope,asOf:new Date().toISOString()})
 }catch(error){return financialFailure(error)}
}
