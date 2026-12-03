import { PAYOUT_STATUSES } from './types'
import type { PayoutStatus, WalletBalance, WalletPayoutView } from './types'
import { isWalletTimestamp, isXofAmount } from './validation'

export interface PayoutAggregate {
  count: number
  /** Null means arithmetic cannot be represented safely, not zero. */
  grossAmount: number | null
}
export interface MonthlyPayoutAggregate extends PayoutAggregate {
  month: string
  status: PayoutStatus
}
function add(total: PayoutAggregate, amount: number): PayoutAggregate {
  const sum = total.grossAmount !== null && isXofAmount(amount)
    ? total.grossAmount + amount : null
  return { count: total.count + 1, grossAmount: isXofAmount(sum) ? sum : null }
}
export function groupPayoutsByStatus(payouts: readonly WalletPayoutView[]): Record<PayoutStatus, PayoutAggregate> {
  const groups: Record<PayoutStatus, PayoutAggregate> = {
    pending: { count: 0, grossAmount: 0 }, approved: { count: 0, grossAmount: 0 },
    paid: { count: 0, grossAmount: 0 }, rejected: { count: 0, grossAmount: 0 },
  }
  for (const payout of payouts) {
    if (PAYOUT_STATUSES.includes(payout.status)) groups[payout.status] = add(groups[payout.status], payout.grossAmount)
  }
  return groups
}

/** Group by request creation month in UTC (Abidjan), not the month of confirmed payment. */
export function groupPayoutsByMonth(payouts: readonly WalletPayoutView[]): MonthlyPayoutAggregate[] | null {
  const groups = new Map<string, MonthlyPayoutAggregate>()
  for (const payout of payouts) {
    if (!isWalletTimestamp(payout.createdAt) || !PAYOUT_STATUSES.includes(payout.status)) return null
    const month = new Date(payout.createdAt).toISOString().slice(0, 7)
    if (!/^\d{4}-\d{2}$/.test(month)) return null
    const key = month + ':' + payout.status
    const current = groups.get(key) ?? { month, status: payout.status, count: 0, grossAmount: 0 }
    groups.set(key, { month, status: payout.status, ...add(current, payout.grossAmount) })
  }
  return Array.from(groups.values()).sort((a,b) => a.month.localeCompare(b.month) || PAYOUT_STATUSES.indexOf(a.status) - PAYOUT_STATUSES.indexOf(b.status))
}

export interface BalanceDistribution {
  grossRevenue: number
  grossWithdrawn: number
  grossReserved: number
  grossAvailable: number
}
/** A distribution must reconcile; no fabricated shares or negative slices. */
export function getBalanceDistribution(balance: WalletBalance): BalanceDistribution | null {
  if (balance.state !== 'available' || !balance.value.reconciled) return null
  const { grossRevenue, grossWithdrawn, grossReserved, grossAvailable } = balance.value
  if (![grossRevenue,grossWithdrawn,grossReserved,grossAvailable].every(isXofAmount) ||
      grossWithdrawn > grossRevenue || grossReserved > grossRevenue - grossWithdrawn ||
      grossAvailable !== grossRevenue - grossWithdrawn - grossReserved) return null
  return { grossRevenue, grossWithdrawn, grossReserved, grossAvailable }
}

/** Recent payout requests, not an invented sales ledger. No mutation of source order. */
export function getRecentActivity(payouts: readonly WalletPayoutView[], limit = 5): WalletPayoutView[] {
  if (!Number.isSafeInteger(limit) || limit < 0) return []
  return payouts.filter(row => isWalletTimestamp(row.createdAt))
    .slice().sort((a,b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id)).slice(0, limit)
}
