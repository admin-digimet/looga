import type {Dataset,Reservation} from './types'
import {admissions,reservationMoney} from './metrics'
export type EntryStatus='none'|'partial'|'complete'|'unavailable'
export type ParticipantFilters={query:string;category:string;status:'all'|Reservation['status'];entry:'all'|EntryStatus}
export const PAGE_SIZE=20
export const emptyParticipantFilters:ParticipantFilters={query:'',category:'',status:'all',entry:'all'}
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
export function participantModel(data:Dataset,eventId:string,filters:ParticipantFilters,page:number){
 const types=new Map(data.ticketTypes.filter(t=>t.eventId===eventId).map(t=>[t.id,t.name]))
 const a=admissions(data,eventId)
 const rows=data.reservations.filter(r=>r.eventId===eventId&&Date.parse(r.confirmedAt)<=Date.parse(data.asOf)).map(r=>{
 const entered=r.status==='confirmed'?(a.byReservation.get(r.id)??0):0
 const entry:EntryStatus=r.status!=='confirmed'?'unavailable':entered===0?'none':entered>=r.quantity?'complete':'partial'
 return {...r,category:types.get(r.ticketTypeId)??'Catégorie inconnue',entered,entry,...reservationMoney(r)}
 }).sort((a,b)=>b.confirmedAt.localeCompare(a.confirmedAt)||a.id.localeCompare(b.id))
 const valid=rows.filter(r=>r.status==='confirmed')
 const query=normalize(filters.query)
 const matches=rows.filter(r=>(!query||normalize(r.buyerName+' '+r.id).includes(query))&&(!filters.category||r.ticketTypeId===filters.category)&&(filters.status==='all'||r.status===filters.status)&&(filters.entry==='all'||r.entry===filters.entry))
 const pages=Math.max(1,Math.ceil(matches.length/PAGE_SIZE)),current=Math.max(1,Math.min(pages,Number.isFinite(page)?Math.floor(page):1))
 return {rows:matches.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE),matched:matches.length,page:current,pages,total:rows.length,confirmed:valid.length,buyers:new Set(valid.map(r=>r.buyerId)).size,places:valid.reduce((s,r)=>s+r.quantity,0),entered:valid.reduce((s,r)=>s+r.entered,0)}
}
