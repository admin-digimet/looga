import type {Event} from '../../types'
export function stockMetrics(event:Pick<Event,'ticket_types'>){
 const types=event.ticket_types
 if(!types||!types.length)return null
 if(types.some(t=>!Number.isSafeInteger(t.stock_total)||!Number.isSafeInteger(t.stock_remaining)||t.stock_total<0||t.stock_remaining<0||t.stock_remaining>t.stock_total))return null
 const capacity=types.reduce((n,t)=>n+t.stock_total,0),remaining=types.reduce((n,t)=>n+t.stock_remaining,0)
 return {capacity,remaining,allocated:capacity-remaining,fill:capacity?100*(capacity-remaining)/capacity:null}
}
export function eventStart(event:Pick<Event,'event_date'|'event_time'>){
 const d=event.event_date,t=event.event_time
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!/^\d{2}:\d{2}(:\d{2})?$/.test(t))return null
 const value=Date.parse(d+'T'+(t.length===5?t+':00':t)+'Z')
 return Number.isFinite(value)?value:null
}
export function choosePriority(events:Event[],now:number){
 return events.filter(e=>e.status==='published'&&(eventStart(e)??-Infinity)>now).sort((a,b)=>eventStart(a)!-eventStart(b)!||a.id.localeCompare(b.id))[0]??null
}
