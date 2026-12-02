import type { Dataset, Reservation } from './types'
export const COMMISSION_RATE=0.08
export function reservationMoney(r:Reservation) {
 const gross=r.unitPrice*r.quantity
 const fee=Math.round(r.unitPrice*COMMISSION_RATE)*r.quantity
 return {gross,fee,net:gross-fee}
}
export function ratio(n:number,d:number):number|null { return d>0?n/d*100:null }
export function confirmed(d:Dataset,eventId:string) {
 return d.reservations.filter(r=>r.eventId===eventId&&r.status==='confirmed'&&Date.parse(r.confirmedAt)<=Date.parse(d.asOf))
}
// Partial admissions are explicit; duplicates/refusals never increment the count.
export function admissions(d:Dataset,eventId:string) {
 const rows=confirmed(d,eventId), byId=new Map(rows.map(r=>[r.id,r])), used=new Map<string,number>()
 let refused=0, duplicates=0, invalid=0
 const scans=d.scans.filter(s=>s.eventId===eventId&&Date.parse(s.at)<=Date.parse(d.asOf)).sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))
 const seen=new Set<string>()
 for(const s of scans){
  if(seen.has(s.id)) continue
  seen.add(s.id)
  if(s.result!=='valid'){refused++;if(s.result==='duplicate')duplicates++;else invalid++;continue}
  const r=byId.get(s.reservationId??'')
  if(!r||!Number.isInteger(s.admittedQuantity)||s.admittedQuantity<=0||Date.parse(s.at)<Date.parse(r.confirmedAt)) continue
  const prior=used.get(r.id)??0
  used.set(r.id,prior+Math.min(s.admittedQuantity,Math.max(0,r.quantity-prior)))
 }
 return {entered:[...used.values()].reduce((a,b)=>a+b,0),refused,duplicates,invalid,byReservation:used}
}
export function eventMetrics(d:Dataset,eventId:string) {
 const rows=confirmed(d,eventId), a=admissions(d,eventId)
 const types=d.ticketTypes.filter(t=>t.eventId===eventId).map(t=>{
  const rs=rows.filter(r=>r.ticketTypeId===t.id), reserved=rs.reduce((s,r)=>s+r.quantity,0)
  const money=rs.reduce((s,r)=>{const m=reservationMoney(r);return {gross:s.gross+m.gross,fee:s.fee+m.fee,net:s.net+m.net}}, {gross:0,fee:0,net:0})
  return {...t,reserved,remaining:Math.max(0,t.capacity-reserved),fill:ratio(reserved,t.capacity),entered:rs.reduce((s,r)=>s+(a.byReservation.get(r.id)??0),0),...money}
 })
 const sum=(key:'capacity'|'reserved'|'remaining'|'gross'|'fee'|'net')=>types.reduce((s,t)=>s+t[key],0)
 const reserved=sum('reserved'),capacity=sum('capacity'),paid=rows.filter(r=>r.unitPrice>0).reduce((s,r)=>s+r.quantity,0)
 const assigned=d.assignments.filter(a=>a.eventId===eventId&&Date.parse(a.assignedAt)<=Date.parse(d.asOf)&&(!a.removedAt||Date.parse(a.removedAt)>Date.parse(d.asOf)))
 return {types,capacity,reserved,remaining:sum('remaining'),paid,free:reserved-paid,buyers:new Set(rows.map(r=>r.buyerId)).size,gross:sum('gross'),fee:sum('fee'),net:sum('net'),fill:ratio(reserved,capacity),averagePaid:paid?sum('gross')/paid:null,entered:a.entered,refused:a.refused,duplicates:a.duplicates,invalid:a.invalid,admissionRate:ratio(a.entered,reserved),notAdmitted:reserved-a.entered,agents:new Set(assigned.map(a=>a.agentId)).size}
}
