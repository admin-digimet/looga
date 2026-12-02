import type { ActivityCategory, DashboardActivity, DashboardSnapshot } from './model'
export type ActivityFilter = 'all' | ActivityCategory
export const ACTIVITY_FILTERS: readonly {id:ActivityFilter;label:string}[]=[
 {id:'all',label:'Tout'},{id:'sales',label:'Ventes'},{id:'events',label:'Événements'},{id:'finance',label:'Finances'},{id:'team',label:'Équipe'}
]
export function activityFeed(snapshot:DashboardSnapshot,filter:ActivityFilter='all'):DashboardActivity[]{
 const now=Date.parse(snapshot.asOf)
 if(!Number.isFinite(now))throw new RangeError('Invalid reference date')
 const seen=new Set<string>()
 return snapshot.activities.filter(a=>{
  const t=Date.parse(a.occurredAt)
  return Number.isFinite(t)&&t<=now&&(filter==='all'||a.category===filter)
 }).sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)||a.id.localeCompare(b.id)).filter(a=>{if(seen.has(a.id))return false;seen.add(a.id);return true})
}
export function activityAge(occurredAt:string,asOf:string):string{
 const age=Date.parse(asOf)-Date.parse(occurredAt)
 if(!Number.isFinite(age)||age<0)return 'Date indisponible'
 const minutes=Math.floor(age/60000)
 if(minutes<1)return 'À l’instant'
 if(minutes<60)return 'Il y a '+minutes+' min'
 const hours=Math.floor(minutes/60)
 if(hours<24)return 'Il y a '+hours+' h'
 const days=Math.floor(hours/24)
 return 'Il y a '+days+' j'
}
