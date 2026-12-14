import {NextResponse,type NextRequest} from 'next/server'
import {createClient} from '@/lib/supabase/server'
import {aggregateConfirmedParticipants,CONFIRMED_TICKET_STATUSES,csvCell,csvSafeText,loadAllPages,PARTICIPANT_PAGE_SIZE} from '@/lib/events/live-participants'

type Params={params:Promise<{id:string}>}
const privateJson=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'private, no-store','Vary':'Cookie'}})
const profileName=(v:unknown):string|null=>{const profile=Array.isArray(v)?v[0]:v;if(!profile||typeof profile!=='object'||!('name'in profile))return null;return csvSafeText((profile as {name:unknown}).name)||null}

export async function GET(request:NextRequest,{params}:Params){
 const {id}=await params,supabase=await createClient(),{data:{user}}=await supabase.auth.getUser()
 if(!user)return privateJson({error:'Non autorisé.'},401)
 const {data:organizer,error:orgError}=await supabase.from('organizers').select('id').eq('user_id',user.id).maybeSingle()
 if(orgError)return privateJson({error:'Autorisation indisponible.'},503)
 if(!organizer)return privateJson({error:'Accès refusé.'},403)
 const {data:event,error:eventError}=await supabase.from('events').select('id,ticket_types(id,name)').eq('id',id).eq('organizer_id',organizer.id).maybeSingle()
 if(eventError)return privateJson({error:'Événement indisponible.'},503)
 if(!event)return privateJson({error:'Événement introuvable.'},404)
 const paramsUrl=request.nextUrl.searchParams,rawPage=paramsUrl.get('page')??'1',page=Number(rawPage)
 const query=csvSafeText(paramsUrl.get('q')).slice(0,100),category=paramsUrl.get('category')??'',status=paramsUrl.get('status')??'all',exportCsv=paramsUrl.get('export')==='csv'
 if(!/^\d+$/.test(rawPage)||!Number.isSafeInteger(page)||page<1||!Number.isSafeInteger((page-1)*PARTICIPANT_PAGE_SIZE)||(!['all','valid','used','pending','expired','cancelled'].includes(status)))return privateJson({error:'Filtres invalides.'},422)
 const escaped=query.replace(/[\\%_,().]/g,' ')
 const filtered=()=>{let q=supabase.from('tickets').select('id,user_id,reservation_id,ticket_number,quantity,total_price,status,ticket_type_id,purchased_at,created_at,profiles:user_id(name),profile_search:user_id(),ticket_types(id,name)',{count:'exact'}).eq('event_id',id)
  if(status!=='all')q=q.eq('status',status)
  if(category)q=q.eq('ticket_type_id',category)
  if(query)q=q.ilike('profile_search.name',`%${escaped}%`).or(`ticket_number.ilike.%${escaped}%,profile_search.not.is.null`)
  return q.order('created_at',{ascending:false}).order('id',{ascending:false})
 }
 const confirmedRows=await loadAllPages((from,to)=>supabase.from('tickets').select('id,user_id,reservation_id,quantity',{count:'exact'}).eq('event_id',id).in('status',[...CONFIRMED_TICKET_STATUSES]).order('id').range(from,to))
 if(!confirmedRows)return privateJson({error:'Indicateurs participants indisponibles.'},503)
 const stats=aggregateConfirmedParticipants(confirmedRows)
 if(!stats)return privateJson({error:'Données de réservation invalides.'},503)
 if(exportCsv){
  const rows=await loadAllPages((from,to)=>filtered().range(from,to))
  if(!rows)return privateJson({error:'Export indisponible.'},503)
  if(rows.some(r=>!r.id||!Number.isSafeInteger(r.quantity)||r.quantity<0||!Number.isSafeInteger(r.total_price)||r.total_price<0||typeof r.ticket_number!=='string'||!r.ticket_number||typeof r.status!=='string'))return privateJson({error:'Données de réservation invalides.'},503)
  const names=new Map((event.ticket_types??[]).map(t=>[t.id,t.name]))
  const head=['Référence','Acheteur','Catégorie','Date de réservation','Quantité','Montant facial (FCFA)','Statut du billet']
  const body=rows.map(r=>[r.ticket_number,profileName(r.profiles),names.get(r.ticket_type_id),r.purchased_at??r.created_at,r.quantity,r.total_price,r.status].map(csvSafeText).map(csvCell).join(';'))
  return new Response('\uFEFF'+[head.map(csvCell).join(';'),...body].join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="participants.csv"','Cache-Control':'private, no-store','Vary':'Cookie'}})
 }
 const {data:rows,error,count}=await filtered().range((page-1)*PARTICIPANT_PAGE_SIZE,page*PARTICIPANT_PAGE_SIZE-1)
 if(error)return privateJson({error:'Réservations indisponibles.'},503)
 if(!rows)return privateJson({error:'Réservations indisponibles.'},503)
 if(rows.some(r=>!r.id||!Number.isSafeInteger(r.quantity)||r.quantity<0||!Number.isSafeInteger(r.total_price)||r.total_price<0||typeof r.ticket_number!=='string'||!r.ticket_number||typeof r.status!=='string'))return privateJson({error:'Données de réservation invalides.'},503)
 const types=new Map((event.ticket_types??[]).map(t=>[t.id,t.name]))
 return privateJson({rows:rows.map(r=>({id:r.id,reference:r.ticket_number,buyerName:profileName(r.profiles),category:types.get(r.ticket_type_id)??null,quantity:r.quantity,amount:r.total_price,status:r.status,bookedAt:r.purchased_at??r.created_at,admitted:null})),page,pageSize:PARTICIPANT_PAGE_SIZE,total:count??null,pages:count===null?null:Math.max(1,Math.ceil(count/PARTICIPANT_PAGE_SIZE)),stats,ticketTypes:event.ticket_types??[]})
}
