import type {Dataset,DemoEvent} from './types'
import {confirmed,eventMetrics} from './metrics'
export type RevenueMode='gross'|'net'
export function ticketingModel(data:Dataset,event:DemoEvent,mode:RevenueMode){
 const m=eventMetrics(data,event.id)
 return {...m,revenue:m[mode],categories:m.types.map(t=>({...t,revenue:t[mode]}))}
}
export function categoryReservations(data:Dataset,eventId:string,categoryId:string){
 return confirmed(data,eventId).filter(r=>r.ticketTypeId===categoryId)
}
