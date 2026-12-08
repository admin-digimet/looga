/** T02.20 contracts only. All transport in this module is an injected synthetic double. */
export type Completeness='complete'|'partial'|'unknown'
export type Failure='session'|'denied'|'missing'|'network'|'invalid'|'conflict'|'unavailable'
export type Response<T>={ok:true;data:T;coverage:Completeness}|{ok:false;reason:Failure}
export type AgentRow={id:string;displayName:string;firstName:string|null;lastName:string|null;email:string|null;active:boolean;createdAt:string|null}
export type EventRow={id:string;title:string;sourceStatus:string;startAt:string|null;endAt:string|null;effective:boolean|null}
export type AssignmentRow={id:string;eventId:string;agentId:string;assignedAt:string|null;removedAt:string|null;current:boolean}
export type ScanRow={id:string;agentId:string|null;eventId:string;result:'valid'|'duplicate'|'invalid';at:string}
export type Snapshot={agents:Response<AgentRow[]>;events:Response<EventRow[]>;assignments:Response<AssignmentRow[]>;scans:Response<ScanRow[]>;invitations:Response<never[]>;audit:Response<never[]>}
export type Request='agents'|'events'|'assignments'|'scans'|'invitations'|'audit'
export type Wire={status:number;body:unknown;coverage?:Completeness}
export type Transport={read:(resource:Request)=>Promise<Wire>}
export type Command={kind:'status';id:string;active:boolean;operationId:string}|{kind:'assign'|'remove';id:string;eventId:string;operationId:string}|{kind:'invite'|'edit';operationId:string}
export type CommandResult={state:'confirmed';operationId:string}|{state:'blocked'|'unknown'|'failed';reason:Failure}
export interface AsyncTeamProvider {load():Promise<Snapshot>;detail(id:string):Promise<Response<AgentRow>>;command(action:Command):Promise<CommandResult>}
const fail=(reason:Failure):{ok:false;reason:Failure}=>({ok:false,reason})
const object=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0
const date=(x:unknown):string|null=>typeof x==='string'&&Number.isFinite(Date.parse(x))?x:null
const iso=(x:unknown):string|null=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x))?x:null
export const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
function statusReason(s:number):Failure{return s===401?'session':s===403?'denied':s===404?'missing':s===409?'conflict':s===422?'invalid':'unavailable'}
function rows<T>(w:Wire,adapt:(x:unknown)=>T|null):Response<T[]>{
 if(w.status!==200)return fail(statusReason(w.status))
 if(!Array.isArray(w.body))return fail('invalid')
 const parsed=w.body.map(adapt)
 if(parsed.some(x=>x===null))return fail('invalid')
 const data=parsed as T[]
 return {ok:true,data,coverage:w.coverage==='complete'||w.coverage==='partial'?w.coverage:'unknown'}
}
export function agentRow(x:unknown,org:string):AgentRow|null{
 if(!object(x)||x.organizer_id!==org||!nonempty(x.id)||!nonempty(x.name)||typeof x.is_active!=='boolean')return null
 // Do not guess names, email or Auth identifier. Allowlist display fields only.
 return {id:x.id,displayName:x.name,firstName:nonempty(x.first_name)?x.first_name:null,lastName:nonempty(x.last_name)?x.last_name:null,email:null,active:x.is_active,createdAt:date(x.created_at)}
}
export function eventRow(x:unknown,org:string):EventRow|null{
 if(!object(x)||x.organizer_id!==org||!nonempty(x.id)||!nonempty(x.title)||!nonempty(x.status))return null
 const startAt=iso(x.start_at),endAt=iso(x.end_at),reliable=!!startAt&&!!endAt&&Date.parse(endAt)>Date.parse(startAt)
 return {id:x.id,title:x.title,sourceStatus:x.status,startAt,endAt:reliable?endAt:null,effective:['draft','past','cancelled'].includes(x.status)?false:null}
}
export function assignmentRow(x:unknown,agents:Set<string>,events:Set<string>):AssignmentRow|null{
 if(!object(x)||!nonempty(x.id)||!nonempty(x.event_id)||!nonempty(x.staff_id)||!agents.has(x.staff_id)||!events.has(x.event_id))return null
 return {id:x.id,eventId:x.event_id,agentId:x.staff_id,assignedAt:date(x.assigned_at),removedAt:null,current:true}
}
export function scanRow(x:unknown,org:string,agents:Set<string>,events:Set<string>):ScanRow|null{
 if(!object(x)||x.organizer_id!==org||!nonempty(x.id)||!nonempty(x.event_id)||!events.has(x.event_id)||!iso(x.scanned_at))return null
 const result=x.status==='already_used'?'duplicate':x.status
 if(result!=='valid'&&result!=='duplicate'&&result!=='invalid')return null
 // Only a separately verified canonical reference is usable. Raw staff_id is not proof.
 const agentId=typeof x.staff_account_id==='string'&&agents.has(x.staff_account_id)?x.staff_account_id:null
 return {id:x.id,agentId,eventId:x.event_id,result,at:x.scanned_at as string}
}
function unique<T extends {id:string}>(r:Response<T[]>):Response<T[]>{
 if(!r.ok)return r
 const m=new Map<string,T>()
 for(const x of r.data){const prev=m.get(x.id);if(prev&&JSON.stringify(prev)!==JSON.stringify(x))return fail('invalid');m.set(x.id,x)}
 return {...r,data:Array.from(m.values())}
}
const ids=<T extends {id:string}>(r:Response<T[]>)=>new Set(r.ok?r.data.map(x=>x.id):[])
export function makeProvider(transport:Transport,org:string):AsyncTeamProvider{
 const read=async(resource:Request):Promise<Wire>=>{try{return await transport.read(resource)}catch{return {status:503,body:null}}}
 const list=async()=>unique(rows(await read('agents'),x=>agentRow(x,org)))
 return {
  async load(){
   const [agents,events]=await Promise.all([list(),read('events').then(w=>unique(rows(w,x=>eventRow(x,org))))])
   const [a,s]=await Promise.all([read('assignments'),read('scans')])
   const dependencyComplete=agents.ok&&events.ok&&agents.coverage==='complete'&&events.coverage==='complete'
   const bounded=(w:Wire):Wire=>dependencyComplete?w:{...w,coverage:'partial'}
   const assignments=a.status!==200?fail(statusReason(a.status)):agents.ok&&events.ok?unique(rows(bounded(a),x=>assignmentRow(x,ids(agents),ids(events)))):fail('unavailable')
   const scans=s.status!==200?fail(statusReason(s.status)):agents.ok&&events.ok?unique(rows(bounded(s),x=>scanRow(x,org,ids(agents),ids(events)))):fail('unavailable')
   // A scope/session failure invalidates the entire snapshot, not just one section.
   const rejected=[agents,events,assignments,scans].find(x=>!x.ok&&(x.reason==='session'||x.reason==='denied'))
   if(rejected&&!rejected.ok){const f=fail(rejected.reason);return {agents:f,events:f,assignments:f,scans:f,invitations:f,audit:f}}
   return {agents,events,assignments,scans,invitations:fail('unavailable'),audit:fail('unavailable')}
  },
  async detail(id){const r=await list();if(!r.ok)return r;const item=r.data.find(a=>a.id===id);return item?{ok:true,data:item,coverage:r.coverage}:fail(r.coverage==='complete'?'missing':'unavailable')},
  async command(_action){return {state:'blocked',reason:'unavailable'}}
 }
}
export const count=<T>(r:Response<T[]>):number|null=>r.ok&&r.coverage==='complete'?r.data.length:null
export function stats(r:Response<ScanRow[]>,agentId?:string){
 if(!r.ok||r.coverage!=='complete')return {total:null,valid:null,duplicate:null,invalid:null,unassigned:null,admissions:null}
 const data=agentId?r.data.filter(x=>x.agentId===agentId):r.data
 // Unattributed scans prevent a definitive per-agent total.
 if(agentId&&r.data.some(x=>x.agentId===null))return {total:null,valid:null,duplicate:null,invalid:null,unassigned:null,admissions:null}
 return {total:data.length,valid:data.filter(x=>x.result==='valid').length,duplicate:data.filter(x=>x.result==='duplicate').length,invalid:data.filter(x=>x.result==='invalid').length,unassigned:data.filter(x=>x.agentId===null).length,admissions:null}
}
export function eventTeam(s:Snapshot,eventId:string){
 if(!s.agents.ok||!s.assignments.ok||!s.events.ok||!s.events.data.some(e=>e.id===eventId)||[s.agents,s.assignments,s.events].some(r=>r.coverage!=='complete'))return null
 const assigned=new Set(s.assignments.data.filter(a=>a.current&&a.eventId===eventId).map(a=>a.agentId))
 return {assigned:s.agents.data.filter(a=>assigned.has(a.id)),available:s.agents.data.filter(a=>a.active&&!assigned.has(a.id)),inactive:s.agents.data.filter(a=>!a.active&&!assigned.has(a.id)),activeCount:s.agents.data.filter(a=>a.active&&assigned.has(a.id)).length}
}
export const tabs=['agents','assignments','activity'] as const
export type Tab=typeof tabs[number]
export function intendedRoute(id?:string,tab:Tab='agents'){
 return id&&/^[A-Za-z0-9_-]{1,128}$/.test(id)?'/team/'+id:'/team?tab='+tab
}
export function acceptReceipt(operationId:string,w:Wire):CommandResult{
 if(w.status===200&&object(w.body)&&w.body.operationId===operationId&&w.body.confirmed===true)return {state:'confirmed',operationId}
 return w.status===401||w.status===403||w.status===409||w.status===422?{state:'failed',reason:statusReason(w.status)}:{state:'unknown',reason:'unavailable'}
}
export type Scenario='normal'|'empty'|'partial'|'error'|'session'|'denied'|'foreign'|'malformed'
export function syntheticTransport(scenario:Scenario):Transport{
 const org='org-demo'
 const agents=[{id:'historical-01',organizer_id:org,name:'Koffi Kouamé',is_active:true,created_at:'2025-02-01T10:00:00Z',user_id:'private-demo'},{id:'historical-02',organizer_id:org,name:'Awa Traoré',is_active:false,created_at:'2025-03-01T10:00:00Z'}]
 const events=[{id:'event-01',organizer_id:org,title:'Abidjan Night Session',status:'published',event_date:'2026-12-10',event_time:'20:00'}]
 const assignments=[{id:'relation-01',staff_id:'historical-01',event_id:'event-01',assigned_at:'2026-12-01T08:00:00Z'}]
 const scans=[{id:'scan-01',organizer_id:org,event_id:'event-01',staff_account_id:'historical-01',status:'valid',scanned_at:'2026-12-01T10:00:00Z'},{id:'scan-02',organizer_id:org,event_id:'event-01',staff_id:'legacy-unknown',status:'already_used',scanned_at:'2026-12-01T11:00:00Z'}]
 const data={agents,events,assignments,scans,invitations:[],audit:[]}
 return {async read(resource){
  if(scenario==='error')throw Error('synthetic failure')
  if(scenario==='session'||scenario==='denied')return {status:scenario==='session'?401:403,body:null}
  if(resource==='agents'&&scenario==='foreign')return {status:200,body:[...agents,{...agents[0],id:'foreign',organizer_id:'org-other'}],coverage:'complete'}
  if(resource==='agents'&&scenario==='malformed')return {status:200,body:{error:'invalid'}}
  return {status:200,body:scenario==='empty'?[]:data[resource],coverage:scenario==='partial'?'partial':'complete'}
 }}
}
export const previewProvider=(scenario:Scenario)=>makeProvider(syntheticTransport(scenario),'org-demo')
