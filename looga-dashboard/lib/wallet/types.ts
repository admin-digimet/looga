/** R23.02 — Pure contracts, no financial side effects. */
export const PAYOUT_METHODS = ['mtn_momo', 'orange_money', 'wave', 'bank_transfer'] as const
export const PAYOUT_STATUSES = ['pending', 'approved', 'paid', 'rejected'] as const
export type PayoutMethod = typeof PAYOUT_METHODS[number]
export type PayoutStatus = typeof PAYOUT_STATUSES[number]
export type MobileMoneyMethod = Exclude<PayoutMethod, 'bank_transfer'>

/** Existing read contract; amounts are gross integer XOF. */
export interface OrganizerBalance {
  revenue_total: number
  paid_out: number
  locked: number
  available: number
}
export interface BankDetails {
  holder?: string
  bank?: string
  account?: string
}
export interface PayoutRequest {
  id: string
  amount: number
  method: PayoutMethod
  phone_number: string | null
  bank_details: BankDetails | null
  status: PayoutStatus
  admin_note: string | null
  reviewed_at: string | null
  paid_at: string | null
  created_at: string
}
export interface PayoutsResponse {
  balance: OrganizerBalance
  requests: readonly PayoutRequest[]
}
export interface WalletBalanceView {
  currency: 'XOF'
  basis: 'gross'
  grossRevenue: number
  grossWithdrawn: number
  grossReserved: number
  grossAvailable: number
  estimatedWithdrawalFee: number | null
  estimatedWithdrawalNet: number | null
  reconciled: boolean
}
export interface WalletPayoutView {
  id: string
  grossAmount: number
  estimatedCommission: number | null
  estimatedNet: number | null
  method: PayoutMethod
  status: PayoutStatus
  maskedDestination: string | null
  createdAt: string
  reviewedAt: string | null
  paidAt: string | null
  note: string | null
}
export type WalletBalance =
  | { state: 'available'; value: WalletBalanceView }
  | { state: 'unavailable'; message: string }
export type WalletTab = 'overview' | 'transactions' | 'payouts' | 'accounts' | 'documents'
export interface WalletFilters {
  search: string
  status: PayoutStatus | 'all'
  method: PayoutMethod | 'all'
  from: string | null
  to: string | null
}
export type WalletCapability = 'available' | 'unavailable' | 'restricted'
export interface WalletCapabilities {
  balance: WalletCapability
  payoutHistory: WalletCapability
  transactionHistory: WalletCapability
  withdrawal: WalletCapability
  salesHistory: WalletCapability
  financialCharts: WalletCapability
  savedAccounts: WalletCapability
  financialExports: WalletCapability
  officialReceipts: WalletCapability
}
export interface WalletTransaction {
  id: string
  type: string
  amount: number
  direction: 'in' | 'out'
  occurredAt: string
  status: string
  label: string
  eventId: string | null
  source: string
}
export interface WalletSnapshot {
  source: 'preview'
  balance: WalletBalance
  payouts: readonly WalletPayoutView[]
  transactions: readonly WalletTransaction[]
  capabilities: WalletCapabilities
  fetchedAt: string
}
export type WalletDataState =
  | { state: 'loading' }
  | { state: 'ready'; data: WalletSnapshot }
  | { state: 'refreshing'; previous: WalletSnapshot }
  | { state: 'unavailable'; message: string; previous?: WalletSnapshot }
  | { state: 'restricted'; message: string }
/** Existing write shape, declared only. Preview must never submit it. */
export type ExistingPayoutPayload =
  | { amount: number; method: MobileMoneyMethod; phone_number: string; bank_details?: never }
  | { amount: number; method: 'bank_transfer'; bank_details: Required<BankDetails>; phone_number?: never }
export type WithdrawalStep = 'amount' | 'destination' | 'review' | 'submitting' | 'success' | 'error'
export type WithdrawalResult =
  | { ok: true; request: PayoutRequest }
  | { ok: false; message: string }
