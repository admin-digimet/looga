import type { DemoEvent, Lifecycle, ScenarioId } from '../types'

export const BUYER_FEE_RATE = 0.02
export const ORGANIZER_COMMISSION_RATE = 0.08
/** All amounts in integer XOF; estimated, before refunds and actual settlement. */
export interface EstimatedMoney {
  gross: number
  buyerFeeEstimate: number
  buyerTotalEstimate: number
  organizerCommissionEstimate: number
  organizerNetEstimate: number
}
export interface CategoryMetrics extends EstimatedMoney {
  id: string
  name: string
  price: number
  capacity: number | null
  reservations: number
  places: number
  admitted: number
  remaining: number | null
  fillPercent: number | null
}
export interface AdmissionMetrics {
  admitted: number
  notAdmitted: number
  ratePercent: number | null
  refused: number
  duplicates: number
  invalid: number
  inconsistentValidScans: number
  byReservation: Readonly<Record<string, number>>
}
export interface CommandMetrics extends EstimatedMoney {
  buyers: number
  reservations: number
  places: number
  paidPlaces: number
  freePlaces: number
  capacity: number | null
  remaining: number | null
  fillPercent: number | null
  averagePaidPrice: number | null
  admissions: AdmissionMetrics
  categories: readonly CategoryMetrics[]
  /** Not provided by demo data: never infer from sales. */
  availableBalance: null
  refundedAmount: null
  settlementAmount: null
  financialBasis: 'confirmed-sales-estimate-before-refunds'
  currency: 'XOF'
  processorFeesBorneBy: 'looga'
}
export type CommandSnapshot =
  | { kind: 'ready'; source: 'demo'; asOf: string; event: DemoEvent; lifecycle: Lifecycle; metrics: CommandMetrics }
  | { kind: 'empty'; source: 'demo'; reason: 'no-event'; metrics: null }
  | { kind: 'unavailable'; source: 'demo'; reason: 'provider-unavailable' | 'inconsistent-data'; message: string; metrics: null }
export type CommandScenario = { id: ScenarioId; label: string; snapshot: CommandSnapshot }

// Commercial quote only. Never substitute this for a booked historical fee.
export function salesQuote(unit:number,quantity:number){
 const checked=(value:number)=>{if(!Number.isSafeInteger(value)||value<0)throw RangeError('XOF');return value}
 const gross=checked(checked(unit)*checked(quantity))
 const percent=(n:number,rate:number)=>Number((BigInt(n)*BigInt(Math.round(rate*100))+BigInt(50))/BigInt(100))
 const organizerFee=checked(percent(unit,ORGANIZER_COMMISSION_RATE)*quantity)
 return {gross,organizerFee,net:gross-organizerFee,customerTotal:checked(gross+percent(gross,BUYER_FEE_RATE))}
}
