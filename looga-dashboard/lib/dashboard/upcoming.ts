import type { DashboardSnapshot, DashboardEvent } from './model'
import { calculateKpis } from './kpis'
const DAY=86400000
export function upcomingEvents(snapshot:DashboardSnapshot){
 const now=Date.parse(snapshot.asOf)
 if(!Number.isFinite(now))throw new RangeError('Invalid reference date')
 return snapshot.events.filter(e=>e.status==='published'&&Date.parse(e.startsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)||a.id.localeCompare(b.id))
}
export function upcomingEventSummary(snapshot:DashboardSnapshot,event:DashboardEvent){
 const now=Date.parse(snapshot.asOf),start=Date.parse(event.startsAt)
 if(!Number.isFinite(now)||!Number.isFinite(start)||start<=now||event.status!=='published')throw new RangeError('Not an upcoming event')
 const sales=snapshot.sales.filter(s=>s.eventId===event.id)
 const kpi=calculateKpis({...snapshot,events:[event],sales,balance:null},{start:-8640000000000000,end:8640000000000000})
 // For unknown capacity, count confirmed reservations independently of the denominator.
 const reserved=sales.filter(s=>s.status==='confirmed'&&Date.parse(s.confirmedAt)<=now).reduce((n,s)=>n+s.quantity-s.refundedQuantity,0)
 const days=Math.floor(start/DAY)-Math.floor(now/DAY)
 return {event,days,reserved,capacity:event.capacity,net:kpi.net,fillRate:kpi.fillRate}
}
