import type {Dataset,DemoEvent} from './types'
import {lifecycle,configurationProgress} from './lifecycle'
import {eventMetrics} from './metrics'
export const NEAR_FULL=90
export function cardModel(data:Dataset,event:DemoEvent){
 const state=lifecycle(event,data.asOf), metrics=eventMetrics(data,event.id)
 const days=state==='upcoming'?Math.round((Date.parse(new Date(event.startsAt!).toISOString().slice(0,10)+'T00:00:00Z')-Date.parse(new Date(data.asOf).toISOString().slice(0,10)+'T00:00:00Z'))/86400000):null
 const availability=state!=='upcoming'||metrics.capacity===0?null:metrics.remaining===0?'full':metrics.fill!==null&&metrics.fill>=NEAR_FULL?'near-full':null
 const free=metrics.types.some(t=>t.capacity>0)&&metrics.types.filter(t=>t.capacity>0).every(t=>t.price===0)
 return {state,metrics,days,availability,free,progress:configurationProgress(event),visual:!event.configuration.media?'none':event.category==='club'?'club':event.category==='food'?'food':'concert'}
}
