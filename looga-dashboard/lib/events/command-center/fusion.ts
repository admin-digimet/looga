import type { Dataset, DemoEvent, DemoResult, ScenarioId } from '../types'
import { demoProvider } from '../demo-provider'
import { SCENARIOS } from '../fixtures'
import { commandSnapshot } from './selectors'
import type { CommandMetrics } from './contracts'
import { configurationProgress } from '../lifecycle'

export function loadFusionData(id:string):DemoResult {
 if(id==='date-error'){
  const result=demoProvider.load('S05')
  if(result.kind!=='ready')return result
  return {kind:'ready',data:{...result.data,events:result.data.events.map((e,i)=>i===0?{...e,endsAt:null}:e)}}
 }
 return SCENARIOS.some(s=>s.id===id)?demoProvider.load(id as ScenarioId):{kind:'unavailable',message:'Scénario inconnu.'}
}
/** Validate before projecting event-scoped, normalized data for the existing E14 views. */
export function fusionData(data:Dataset,eventId:string):Dataset|null {
 const snapshot=commandSnapshot({kind:'ready',data},eventId)
 if(snapshot.kind!=='ready')return null
 const iso=(v:string)=>new Date(v).toISOString()
 return {...data,asOf:iso(data.asOf),events:[snapshot.event],ticketTypes:data.ticketTypes.filter(t=>t.eventId===eventId),reservations:data.reservations.filter(r=>r.eventId===eventId&&Number.isFinite(Date.parse(r.confirmedAt))).map(r=>({...r,confirmedAt:iso(r.confirmedAt)})),assignments:data.assignments.filter(a=>a.eventId===eventId),scans:[...new Map(data.scans.filter(s=>s.eventId===eventId&&Date.parse(s.at)<=Date.parse(data.asOf)).map(s=>[s.id,{...s,at:iso(s.at)}])).values()]}
}
export const money=(n:number|null)=>n===null?'Indisponible':new Intl.NumberFormat('fr-FR').format(n)+' FCFA'
export const percent=(n:number|null)=>n===null?'Indisponible':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(n)+' %'
export function overviewItems(e:DemoEvent,m:CommandMetrics){
 return [{label:'Places réservées',value:String(m.places)},{label:'Réservations confirmées',value:String(m.reservations)},{label:'Acheteurs uniques',value:String(m.buyers)},{label:'Remplissage',value:percent(m.fillPercent)},{label:'Entrées validées',value:String(m.admissions.admitted)},{label:'Taux d’admission',value:percent(m.admissions.ratePercent)},{label:'Configuration',value:configurationProgress(e)+' / 4'}]
}
export function overviewAlerts(e:DemoEvent,m:CommandMetrics,state:string):string[]{
 const a:string[]=[]
 if(configurationProgress(e)<4)a.push('Configuration incomplète.')
 if(state==='unknown')a.push('Dates à vérifier. Aucune action de gestion disponible.')
 if(state==='cancelled')a.push('Montants historiques avant remboursements ; aucun solde à verser déduit.')
 if(state==='past')a.push('Événement terminé : consultation uniquement.')
 if(state==='upcoming'||state==='live'){
  if(m.remaining===0&&m.capacity!==null&&m.capacity>0)a.push('Événement complet.')
  else if(m.fillPercent!==null&&m.fillPercent>=90)a.push('Disponibilités limitées.')
 }
 if(m.admissions.inconsistentValidScans)a.push('Des contrôles incohérents ont été détectés.')
 return a
}
export function recentActivity(d:Dataset,eventId:string){
 const cutoff=Date.parse(d.asOf)
 return [...d.reservations.filter(r=>r.eventId===eventId&&r.status==='confirmed'&&Date.parse(r.confirmedAt)<=cutoff).map(r=>({id:'r:'+r.id,at:r.confirmedAt,label:'Réservation confirmée · '+r.quantity+' place(s)'})),...d.scans.filter(s=>s.eventId===eventId&&Date.parse(s.at)<=cutoff).map(s=>({id:'s:'+s.id,at:s.at,label:s.result==='valid'?'Contrôle enregistré · validé':s.result==='duplicate'?'Contrôle enregistré · doublon':'Contrôle enregistré · refusé'})),...d.assignments.filter(a=>a.eventId===eventId&&Date.parse(a.assignedAt)<=cutoff).flatMap((a,i)=>[{id:'a:'+i,at:a.assignedAt,label:'Agent affecté'},...(a.removedAt&&Date.parse(a.removedAt)<=cutoff?[{id:'x:'+i,at:a.removedAt,label:'Agent retiré'}]:[])])].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.id.localeCompare(b.id)).slice(0,5)
}
