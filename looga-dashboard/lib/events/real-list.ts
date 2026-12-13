import type {Event} from '../../types'
import {resolveEventStart,parseInstant,getEventLifecycle} from '../../../packages/event-time'
export function stockMetrics(event:Pick<Event,'ticket_types'>){
 const types=event.ticket_types
 if(!types||!types.length)return null
 if(types.some(t=>!Number.isSafeInteger(t.stock_total)||!Number.isSafeInteger(t.stock_remaining)||t.stock_total<0||t.stock_remaining<0||t.stock_remaining>t.stock_total))return null
 const capacity=types.reduce((n,t)=>n+t.stock_total,0),remaining=types.reduce((n,t)=>n+t.stock_remaining,0)
 return {capacity,remaining,allocated:capacity-remaining,fill:capacity?100*(capacity-remaining)/capacity:null}
}
export function eventStart(event:Pick<Event,'event_date'|'event_time'|'start_at'|'end_at'|'timezone'>){return parseInstant(resolveEventStart(event))}
export function realLifecycle(event:Pick<Event,'event_date'|'event_time'|'start_at'|'end_at'|'timezone'|'status'>,now:number){return getEventLifecycle(event,new Date(now).toISOString())}
export function choosePriority(events:Event[],now:number){
 return events.filter(e=>e.status==='published'&&(eventStart(e)??-Infinity)>now).sort((a,b)=>eventStart(a)!-eventStart(b)!||a.id.localeCompare(b.id))[0]??null
}
