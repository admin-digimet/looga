import type { DemoEvent, Lifecycle } from './types'
export function lifecycle(e:DemoEvent, asOf:string):Lifecycle {
 if(e.status==='draft'||e.status==='cancelled'||e.status==='past') return e.status
 const now=Date.parse(asOf), start=Date.parse(e.startsAt??''), end=Date.parse(e.endsAt??'')
 if(!Number.isFinite(now)||!Number.isFinite(start)) return 'unknown'
 if(Number.isFinite(end)&&end<=start) return 'unknown'
 if(now<start) return 'upcoming'
 if(!Number.isFinite(end)) return 'unknown'
 return now<end?'live':'past'
}
export function configurationProgress(e:DemoEvent) { return Object.values(e.configuration).filter(Boolean).length }
export function priorityEvents(events:DemoEvent[],asOf:string) {
 return events.filter(e=>['live','upcoming'].includes(lifecycle(e,asOf))).sort((a,b)=>{
 const rank=(e:DemoEvent)=>lifecycle(e,asOf)==='live'?0:1
 return rank(a)-rank(b)||Date.parse(a.startsAt!)-Date.parse(b.startsAt!)||a.id.localeCompare(b.id)
 })
}
