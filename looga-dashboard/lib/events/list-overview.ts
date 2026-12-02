import type { Dataset, Lifecycle } from './types'
import { lifecycle, priorityEvents } from './lifecycle'
export type EventScope = 'all' | Lifecycle
export function listOverview(data:Dataset,scope:EventScope){
 const counts:Record<Lifecycle,number>={draft:0,upcoming:0,live:0,past:0,cancelled:0,unknown:0}
 for(const e of data.events)counts[lifecycle(e,data.asOf)]++
 const visible=data.events.filter(e=>scope==='all'||lifecycle(e,data.asOf)===scope)
 const priority=priorityEvents(visible,data.asOf)[0]??null
 return {counts,total:data.events.length,visible,priority,others:visible.filter(e=>e.id!==priority?.id)}
}
