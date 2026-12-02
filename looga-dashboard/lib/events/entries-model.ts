import type {Dataset,DemoEvent,Scan} from './types'
import {admissions,confirmed,eventMetrics} from './metrics'
import {lifecycle} from './lifecycle'
export function assignedAgents(d:Dataset,eventId:string){
 const ids=new Set(d.assignments.filter(a=>a.eventId===eventId&&Date.parse(a.assignedAt)<=Date.parse(d.asOf)&&(!a.removedAt||Date.parse(a.removedAt)>Date.parse(d.asOf))).map(a=>a.agentId))
 return d.agents.filter(a=>ids.has(a.id)&&a.active)
}
export function entryModel(d:Dataset,eventId:string){
 const m=eventMetrics(d,eventId),seen=new Set<string>()
 const journal=d.scans.filter(s=>s.eventId===eventId&&Date.parse(s.at)<=Date.parse(d.asOf)).sort((a,b)=>b.at.localeCompare(a.at)||b.id.localeCompare(a.id)).filter(s=>{if(seen.has(s.id))return false;seen.add(s.id);return true})
 const agents=[...new Set([...assignedAgents(d,eventId).map(a=>a.id),...journal.map(s=>s.agentId)])].map(id=>({id,name:d.agents.find(a=>a.id===id)?.name??id,scans:journal.filter(s=>s.agentId===id).length,refused:journal.filter(s=>s.agentId===id&&s.result!=='valid').length}))
 return {...m,journal,agents}
}
export function simulateScan(d:Dataset,event:DemoEvent,reference:string,agentId:string,quantity:number):{data:Dataset;scan:Scan|null;message:string}{
 if(lifecycle(event,d.asOf)!=='live')return {data:d,scan:null,message:'Simulation réservée aux événements en cours.'}
 if(!assignedAgents(d,event.id).some(a=>a.id===agentId))return {data:d,scan:null,message:'Sélectionne un agent actif affecté à cet événement.'}
 if(!Number.isSafeInteger(quantity)||quantity<=0)return {data:d,scan:null,message:'Quantité invalide.'}
 const r=confirmed(d,event.id).find(r=>r.id===reference.trim()),remaining=r?Math.max(0,r.quantity-(admissions(d,event.id).byReservation.get(r.id)??0)):0
 const result:Scan['result']=!r?'invalid':remaining===0?'duplicate':quantity>remaining?'invalid':'valid'
 let i=d.scans.length;while(d.scans.some(s=>s.id==='sim-'+i))i++
 const scan:Scan={id:'sim-'+i,eventId:event.id,reservationId:r?.id??null,agentId,at:d.asOf,result,admittedQuantity:result==='valid'?quantity:0}
 return {data:{...d,scans:[...d.scans,scan]},scan,message:result==='valid'?quantity+' entrée(s) validée(s).':result==='duplicate'?'Réservation déjà entièrement utilisée.':r?'Quantité supérieure aux places restantes.':'Référence non valide pour cet événement.'}
}
