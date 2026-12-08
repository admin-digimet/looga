import type {State,Period,Filters,Agent,Assignment,Event,Scan} from './contracts'
import {DAY} from './fixtures'
export const defaultFilters:Filters={query:'',status:'all',assignment:'all',event:'all',activity:'all',sort:'recent'}
export const name=(a:{first:string;last:string})=>a.first+' '+a.last
export const norm=(x:string)=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’']/g,"'").trim()
export const agent=(s:State,id:string)=>s.agents.find(a=>a.id===id&&a.org===s.org)
export const event=(s:State,id:string)=>s.events.find(e=>e.id===id&&e.org===s.org)
export const operational=(e:Event|undefined)=>!!e&&['upcoming','live'].includes(e.status)
export const modifiable=(e:Event|undefined)=>!!e&&['draft','upcoming','live'].includes(e.status)
export const effective=(s:State,a:Assignment)=>a.enabled&&agent(s,a.agent)?.active===true&&operational(event(s,a.event))
export const current=(s:State,id:string)=>s.assignments.filter(a=>a.agent===id&&effective(s,a))
export const coverage=(s:State,id:string)=>s.assignments.filter(a=>a.event===id&&effective(s,a)).length
export const scansFor=(s:State,p:Period,id='all',ev='all'):Scan[]=>{
 const seen=new Set<string>()
 return s.scans.filter(l=>l.org===s.org&&l.at<=s.now&&(p==='all'||l.at>s.now-Number(p)*DAY)&&(id==='all'||l.agent===id)&&(ev==='all'||l.event===ev)&&!seen.has(l.id)&&!!seen.add(l.id)).sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id))
}
export const statistics=(logs:Scan[])=>{const valid=logs.filter(l=>l.result==='valid').length,duplicate=logs.filter(l=>l.result==='duplicate').length,invalid=logs.filter(l=>l.result==='invalid').length;return {total:logs.length,valid,duplicate,invalid,refused:duplicate+invalid,rate:logs.length?valid/logs.length:null}}
export const kpis=(s:State,p:Period)=>{const agents=s.agents.filter(a=>a.org===s.org),active=agents.filter(a=>a.active),assigned=active.filter(a=>current(s,a.id).length);return {total:agents.length,active:active.length,inactive:agents.length-active.length,assigned:assigned.length,available:active.length-assigned.length,scans:s.scenario==='ET16'?null:scansFor(s,p).length}}
export function filteredAgents(s:State,p:Period,f:Filters):Agent[]{
 const logs=scansFor(s,p),counts=new Map<string,number>(),last=new Map<string,number>()
 for(const l of logs)counts.set(l.agent,(counts.get(l.agent)||0)+1)
 for(const l of scansFor(s,'all'))if(!last.has(l.agent))last.set(l.agent,l.at)
 return s.agents.filter(a=>a.org===s.org).filter(a=>{
 const count=counts.get(a.id)||0,assigned=current(s,a.id).length>0
 return norm(f.query).split(/\s+/).every(w=>norm(name(a)+' '+a.email).includes(w))&&
 (f.status==='all'||f.status==='active'&&a.active||f.status==='inactive'&&!a.active||f.status==='available'&&a.active&&!assigned||f.status==='assigned'&&assigned)&&
 (f.assignment==='all'||f.assignment==='assigned'&&assigned||f.assignment==='unassigned'&&!assigned)&&
 (f.event==='all'||s.assignments.some(x=>x.agent===a.id&&x.event===f.event&&event(s,x.event)))&&
 (f.activity==='all'||s.scenario!=='ET16'&&(f.activity==='with'?count>0:count===0))
 }).sort((a,b)=>f.sort==='az'?name(a).localeCompare(name(b),'fr'):f.sort==='za'?name(b).localeCompare(name(a),'fr'):f.sort==='old'?a.created-b.created:f.sort==='events'?current(s,b.id).length-current(s,a.id).length:f.sort==='last'?(last.get(b.id)||0)-(last.get(a.id)||0):f.sort==='scansDesc'&&s.scenario!=='ET16'?(counts.get(b.id)||0)-(counts.get(a.id)||0):f.sort==='scansAsc'&&s.scenario!=='ET16'?(counts.get(a.id)||0)-(counts.get(b.id)||0):b.created-a.created)
}
export function conflicts(s:State,id:string,eventId:string,extra:string[]=[]){
 const e=event(s,eventId)
 if(!e||e.start===null||e.end===null||e.end<=e.start)return {overlap:[] as string[],unknown:true}
 let unknown=false
 const overlap:string[]=[]
 const others=new Set([...s.assignments.filter(a=>a.agent===id&&effective(s,a)).map(a=>a.event),...extra])
 for(const oid of others){if(oid===eventId)continue;const o=event(s,oid);if(!o)continue;if(o.start===null||o.end===null||o.end<=o.start){unknown=true;continue}if(o.start<e.end&&e.start<o.end)overlap.push(o.title)}
 return {overlap,unknown}
}
