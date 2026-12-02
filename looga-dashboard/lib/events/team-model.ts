import type {Dataset,DemoEvent} from './types'
import {lifecycle} from './lifecycle'
import {entryModel} from './entries-model'
export const canManageTeam=(d:Dataset,e:DemoEvent)=>['draft','upcoming','live'].includes(lifecycle(e,d.asOf))
export function teamModel(d:Dataset,eventId:string){
 const at=Date.parse(d.asOf)
 const history=d.assignments.filter(a=>a.eventId===eventId&&Date.parse(a.assignedAt)<=at)
 const current=new Set(history.filter(a=>!a.removedAt||Date.parse(a.removedAt)>at).map(a=>a.agentId))
 const activity=entryModel(d,eventId).agents
 const agents=d.agents.map(a=>({...a,assigned:current.has(a.id),scans:activity.find(x=>x.id===a.id)?.scans??0,refused:activity.find(x=>x.id===a.id)?.refused??0}))
 return {assigned:agents.filter(a=>a.assigned),available:agents.filter(a=>a.active&&!a.assigned),inactive:agents.filter(a=>!a.active&&!a.assigned),history:[...history].reverse().map(a=>({...a,name:d.agents.find(x=>x.id===a.agentId)?.name??a.agentId})),activeCount:agents.filter(a=>a.assigned&&a.active).length}
}
export function changeAssignment(d:Dataset,e:DemoEvent,agentId:string,action:'assign'|'remove'){
 if(!canManageTeam(d,e))return {data:d,ok:false,message:'Cet événement est en consultation uniquement.'}
 const a=d.agents.find(x=>x.id===agentId),m=teamModel(d,e.id)
 if(!a)return {data:d,ok:false,message:'Agent inconnu.'}
 if(action==='assign'){
 if(!a.active||m.assigned.some(x=>x.id===agentId))return {data:d,ok:false,message:'Agent indisponible ou déjà affecté.'}
 return {data:{...d,assignments:[...d.assignments,{eventId:e.id,agentId,assignedAt:d.asOf,removedAt:null}]},ok:true,message:a.name+' affecté à l’événement.'}
 }
 if(!m.assigned.some(x=>x.id===agentId))return {data:d,ok:false,message:'Agent non affecté.'}
 const at=Date.parse(d.asOf)
 return {data:{...d,assignments:d.assignments.map(x=>x.eventId===e.id&&x.agentId===agentId&&Date.parse(x.assignedAt)<=at&&(!x.removedAt||Date.parse(x.removedAt)>at)?{...x,removedAt:d.asOf}:x)},ok:true,message:a.name+' retiré. Son historique reste conservé.'}
}
