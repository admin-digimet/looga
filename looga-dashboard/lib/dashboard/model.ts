/** D01: UI-facing contracts, independent of database schema and React. */
export type DashboardPeriod = '7d' | '30d' | '90d' | 'year' | 'all'
export type PreviewScenario = 'new' | 'draft' | 'published' | 'active' | 'imminent' | 'live' | 'payout' | 'unavailable'
export type DashboardMetric = 'gross' | 'net' | 'paidTickets' | 'fillRate' | 'upcoming' | 'available'
export type ActivityCategory = 'sales' | 'events' | 'finance' | 'team'
export type AlertPriority = 'urgent' | 'warning' | 'suggestion'
export type DashboardEvent = {
  id: string
  title: string
  startsAt: string
  endsAt?: string
  status: 'draft' | 'published' | 'cancelled' | 'past'
  capacity: number | null
  remaining: number | null
  scannerCount: number | null
  requiresScanner?: boolean
  draftComplete?: boolean
  ticketsConfigured?: boolean
}
export type DashboardSale = {
  id: string
  eventId: string
  confirmedAt: string
  quantity: number
  grossXof: number
  organizerFeeXof: number
  refundedXof: number
  refundedFeeXof: number
  refundedQuantity: number
  status: 'confirmed' | 'pending' | 'failed'
}
export type DashboardActivity = {
  id: string
  category: ActivityCategory
  title: string
  detail: string
  occurredAt: string
}
export type DashboardBalance = {
  availableXof: number
  lockedXof: number
  basis: 'net' | 'gross'
}
export type DashboardSnapshot = {
  organizer: { name: string; profileComplete: boolean; hasPublishedBefore: boolean }
  asOf: string
  events: readonly DashboardEvent[]
  sales: readonly DashboardSale[]
  activities: readonly DashboardActivity[]
  balance: DashboardBalance | null
  payouts?: readonly {id:string;status:'pending'|'approved'|'paid'|'rejected';reason?:string}[]
}
export type DashboardResult =
  | { status: 'ready'; source: 'demo' | 'live'; snapshot: DashboardSnapshot }
  | { status: 'unavailable'; source: 'demo' | 'live'; message: string }
export interface DashboardProvider {
  load(): DashboardResult | Promise<DashboardResult>
}
