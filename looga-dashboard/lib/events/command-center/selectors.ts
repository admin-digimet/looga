import type { Dataset, DemoResult, Reservation } from '../types'
import { lifecycle } from '../lifecycle'
import { admissions, confirmed, reservationMoney, ratio, COMMISSION_RATE } from '../metrics'
import { BUYER_FEE_RATE, ORGANIZER_COMMISSION_RATE, type EstimatedMoney, type CategoryMetrics, type CommandSnapshot } from './contracts'

const integer = (n: number) => Number.isSafeInteger(n) && n >= 0
const positive = (n: number) => integer(n) && n > 0
const date = (s: string) => Number.isFinite(Date.parse(s))
const unique = (ids: readonly string[]) => ids.every(id => typeof id === 'string' && id.trim().length > 0) && new Set(ids).size === ids.length
const emptyMoney = (): EstimatedMoney => ({ gross: 0, buyerFeeEstimate: 0, buyerTotalEstimate: 0, organizerCommissionEstimate: 0, organizerNetEstimate: 0 })
const keys = ['gross','buyerFeeEstimate','buyerTotalEstimate','organizerCommissionEstimate','organizerNetEstimate'] as const
function addMoney(a: EstimatedMoney, b: EstimatedMoney): EstimatedMoney {
  const result = emptyMoney()
  for (const k of keys) result[k] = a[k] + b[k]
  if (!keys.every(k => integer(result[k]))) throw new Error('Montants hors limites')
  return result
}
/** Provisional unit rounding, consistent with E14 commission. No actual charge. */
export function estimateReservationMoney(r: Pick<Reservation,'unitPrice'|'quantity'>): EstimatedMoney {
  if (!integer(r.unitPrice) || !positive(r.quantity) || COMMISSION_RATE !== ORGANIZER_COMMISSION_RATE) throw new Error('Prix ou quantité invalide')
  const { gross, fee, net } = reservationMoney(r as Reservation)
  const buyerFeeEstimate = Math.round(r.unitPrice * BUYER_FEE_RATE) * r.quantity
  const result = { gross, buyerFeeEstimate, buyerTotalEstimate: gross + buyerFeeEstimate, organizerCommissionEstimate: fee, organizerNetEstimate: net }
  if (!keys.every(k => integer(result[k]))) throw new Error('Montants hors limites')
  return result
}
const moneyFor = (rows: readonly Reservation[]) => rows.reduce((a,r)=>addMoney(a,estimateReservationMoney(r)),emptyMoney())
const sum = (values: readonly number[]) => {
  const n=values.reduce((a,b)=>a+b,0)
  if (!integer(n)) throw new Error('Quantité hors limites')
  return n
}
const unavailable = (message: string): CommandSnapshot => ({kind:'unavailable',source:'demo',reason:'inconsistent-data',message,metrics:null})
/** Pure selector: no network, storage, clock, or mutation; all temporal values use asOf. */
export function commandSnapshot(result: DemoResult, eventId?: string): CommandSnapshot {
  if(result.kind==='unavailable') return {kind:'unavailable',source:'demo',reason:'provider-unavailable',message:result.message,metrics:null}
  const d=result.data
  if(!date(d.asOf) || !unique(d.events.map(e=>e.id))) return unavailable('Référence temporelle ou événement incohérent.')
  const event=eventId===undefined ? d.events[0] : d.events.find(e=>e.id===eventId)
  if(!event) return {kind:'empty',source:'demo',reason:'no-event',metrics:null}
  try {
    const types=d.ticketTypes.filter(t=>t.eventId===event.id)
    const candidates=d.reservations.filter(r=>r.eventId===event.id)
    if(!unique(types.map(t=>t.id)) || !unique(candidates.map(r=>r.id)) || types.some(t=>!integer(t.capacity)||!integer(t.price))) throw new Error('Catégories ou réservations incohérentes')
    if(candidates.some(r=>r.status==='confirmed'&&!date(r.confirmedAt))) throw new Error('Date de confirmation inconnue')
    const rows=confirmed(d,event.id)
    const byType=new Map(types.map(t=>[t.id,t]))
    if(rows.some(r=>!positive(r.quantity)||!integer(r.unitPrice)||!r.buyerId.trim()||!byType.has(r.ticketTypeId))) throw new Error('Réservation confirmée incohérente')
    const scans=d.scans.filter(s=>s.eventId===event.id)
    if(scans.some(s=>!date(s.at))) throw new Error('Date de contrôle inconnue')
    // Normalize dates for E14 sorting; identical scan IDs count once, conflicting IDs fail closed.
    const seen=new Map<string,typeof scans[number]>()
    for(const s of scans.filter(s=>Date.parse(s.at)<=Date.parse(d.asOf))){
      if(!s.id.trim()) throw new Error('Identifiant de contrôle manquant')
      const normalized={...s,at:new Date(s.at).toISOString()}
      const previous=seen.get(s.id)
      if(previous && (previous.at!==normalized.at||previous.reservationId!==s.reservationId||previous.agentId!==s.agentId||previous.result!==s.result||previous.admittedQuantity!==s.admittedQuantity)) throw new Error('Identifiant de contrôle contradictoire')
      seen.set(s.id,normalized)
    }
    const normalizedRows=rows.map(r=>({...r,confirmedAt:new Date(r.confirmedAt).toISOString()}))
    const byId=new Map(normalizedRows.map(r=>[r.id,r]))
    const ordered=[...seen.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id))
    // E14 caps recorded valid scans at reservation capacity; flag malformed/excessive records.
    const used=new Map<string,number>()
    let inconsistentValidScans=0
    for(const s of ordered){
      if(s.result!=='valid') continue
      const r=byId.get(s.reservationId??'')
      if(!r||!positive(s.admittedQuantity)||Date.parse(s.at)<Date.parse(r.confirmedAt)){inconsistentValidScans++;continue}
      const previous=used.get(r.id)??0, remaining=Math.max(0,r.quantity-previous)
      if(s.admittedQuantity>remaining) inconsistentValidScans++
      used.set(r.id,previous+Math.min(s.admittedQuantity,remaining))
    }
    const normalized: Dataset={...d,reservations:normalizedRows,scans:ordered}
    const a=admissions(normalized,event.id)
    const places=sum(rows.map(r=>r.quantity))
    const paidPlaces=sum(rows.filter(r=>r.unitPrice>0).map(r=>r.quantity))
    const capacityKnown=event.configuration.ticketing && types.length>0
    const categories: CategoryMetrics[]=types.map(t=>{
      const rs=rows.filter(r=>r.ticketTypeId===t.id)
      const p=sum(rs.map(r=>r.quantity))
      const capacity=capacityKnown?t.capacity:null
      return {id:t.id,name:t.name,price:t.price,capacity,reservations:rs.length,places:p,admitted:sum(rs.map(r=>a.byReservation.get(r.id)??0)),remaining:capacity===null?null:Math.max(0,capacity-p),fillPercent:capacity===null?null:ratio(p,capacity),...moneyFor(rs)}
    })
    const capacity=capacityKnown?sum(types.map(t=>t.capacity)):null
    const money=moneyFor(rows)
    const state=event.status==='published'&&(!event.startsAt||!event.endsAt||!date(event.startsAt)||!date(event.endsAt)||Date.parse(event.endsAt)<=Date.parse(event.startsAt))?'unknown':lifecycle(event,d.asOf)
    return {kind:'ready',source:'demo',asOf:d.asOf,event,lifecycle:state,metrics:{
      ...money,buyers:new Set(rows.map(r=>r.buyerId)).size,reservations:rows.length,places,paidPlaces,freePlaces:places-paidPlaces,capacity,
      remaining:capacity===null?null:sum(categories.map(c=>c.remaining??0)),fillPercent:capacity===null?null:ratio(places,capacity),averagePaidPrice:paidPlaces?money.gross/paidPlaces:null,
      admissions:{admitted:a.entered,notAdmitted:places-a.entered,ratePercent:ratio(a.entered,places),refused:a.refused,duplicates:a.duplicates,invalid:a.invalid,inconsistentValidScans,byReservation:Object.fromEntries(rows.map(r=>[r.id,a.byReservation.get(r.id)??0]))},
      categories,availableBalance:null,refundedAmount:null,settlementAmount:null,financialBasis:'confirmed-sales-estimate-before-refunds',currency:'XOF',processorFeesBorneBy:'looga'
    }}
  } catch(e) {
    return unavailable(e instanceof Error?e.message:'Données incohérentes.')
  }
}
