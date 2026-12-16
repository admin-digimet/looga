import type { DashboardSnapshot, DashboardSale } from './model'

/** Half-open UTC interval; Abidjan is UTC. End is exclusive. */
export type DashboardWindow = { start: number; end: number }
export type DashboardKpis = {
 gross: number; net: number; paidTickets: number; fillRate: number | null;
 upcoming: number; available: number | null; reserved: number; capacity: number;
 excludedCapacityEvents: number;
}
const integer = (n: number) => Number.isSafeInteger(n) && n >= 0
const timestamp = (s: string) => Date.parse(s)
function requireAmount(n: number, label: string) {
 if (!integer(n)) throw new RangeError('Invalid '+label)
 return n
}
/** Quote only; historical sales use the fee actually recorded, not a second deduction. */
import {BUYER_FEE_RATE,ORGANIZER_COMMISSION_RATE} from '../events/command-center/contracts'
export function quoteTicket(unit:number,quantity:number){
 const checked=(value:number)=>{if(!Number.isSafeInteger(value)||value<0)throw RangeError('XOF');return value}
 const gross=checked(checked(unit)*checked(quantity))
 const percent=(n:number,rate:number)=>Number((BigInt(n)*BigInt(Math.round(rate*100))+BigInt(50))/BigInt(100))
 const organizerFee=checked(percent(unit,ORGANIZER_COMMISSION_RATE)*quantity)
 return {gross,organizerFee,net:gross-organizerFee,customerTotal:checked(gross+percent(gross,BUYER_FEE_RATE))}
}

function checkedSale(s: DashboardSale) {
 const gross=requireAmount(s.grossXof,'gross'), fee=requireAmount(s.organizerFeeXof,'fee')
 const refund=requireAmount(s.refundedXof,'refund'), feeRefund=requireAmount(s.refundedFeeXof,'fee refund')
 const quantity=requireAmount(s.quantity,'quantity'), returned=requireAmount(s.refundedQuantity,'returned quantity')
 if (fee>gross || refund>gross || feeRefund>fee || returned>quantity || fee-feeRefund>gross-refund || (gross===0 && fee!==0)) throw new RangeError('Inconsistent sale '+s.id)
 return { gross:gross-refund, net:gross-refund-fee+feeRefund, reserved:quantity-returned, paidTickets:gross>0?quantity-returned:0 }
}
export function relativeChange(current:number|null, previous:number|null):number|null {
 return current===null || previous===null || !Number.isFinite(current) || !Number.isFinite(previous) || previous<=0 ? null : (current-previous)/previous*100
}
/** Financial flow: sale-confirmation cohort, refunds netted as of snapshot.
 * Fill: event-start cohort, confirmed non-returned tickets through snapshot,
 * including free tickets. Unknown capacity excludes both numerator and denominator.
 * No stock-remaining inference (holds may affect it).
 */
export function calculateKpis(snapshot:DashboardSnapshot, window:DashboardWindow):DashboardKpis {
 const now=timestamp(snapshot.asOf)
 if (!Number.isFinite(now)||!Number.isFinite(window.start)||!Number.isFinite(window.end)||window.start>=window.end) throw new RangeError('Invalid dashboard dates')
 const inWindow=(t:number)=>t>=window.start&&t<window.end
 const ids=new Set(snapshot.events.map(e=>e.id))
 if(ids.size!==snapshot.events.length) throw new RangeError('Duplicate event')
 const seen=new Set<string>()
 const validSales=snapshot.sales.filter(s=>{
  if(seen.has(s.id))throw new RangeError('Duplicate sale')
  seen.add(s.id)
  if(s.status!=='confirmed')return false
  if(!ids.has(s.eventId)||!Number.isFinite(timestamp(s.confirmedAt)))throw new RangeError('Invalid confirmed sale')
  return timestamp(s.confirmedAt)<=now
 }).map(s=>({s, ...checkedSale(s)}))
 let gross=0,net=0,paidTickets=0
 for(const row of validSales) if(inWindow(timestamp(row.s.confirmedAt))){
  gross=requireAmount(gross+row.gross,'gross sum');net=requireAmount(net+row.net,'net sum');paidTickets=requireAmount(paidTickets+row.paidTickets,'ticket sum')
 }
 let capacity=0,reserved=0,excludedCapacityEvents=0,upcoming=0
 for(const event of snapshot.events){
  const start=timestamp(event.startsAt)
  if(!Number.isFinite(start))throw new RangeError('Invalid event date')
  if(event.status==='published'&&start>now)upcoming++
  if((event.status!=='published'&&event.status!=='past')||!inWindow(start))continue
  if(event.capacity===null||event.capacity===0){excludedCapacityEvents++;continue}
  capacity=requireAmount(capacity+requireAmount(event.capacity,'capacity'),'capacity sum')
  for(const row of validSales)if(row.s.eventId===event.id)reserved=requireAmount(reserved+row.reserved,'reservation sum')
 }
 const balance=snapshot.balance
 const available=balance?.basis==='net'?requireAmount(balance.availableXof,'available balance'):null
 return {gross,net,paidTickets,fillRate:capacity>0?reserved/capacity*100:null,upcoming,available,reserved,capacity,excludedCapacityEvents}
}
