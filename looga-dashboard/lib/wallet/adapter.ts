import { commissionFor, netAfterCommission } from '../payouts'
import type { PayoutRequest, WalletBalance, WalletPayoutView } from './types'
import { isXofAmount, validateOrganizerBalance, validatePayoutRequest } from './validation'

/** Use the existing business rule; refuse precision discrepancies at extreme values. */
function estimate(amount: number): { fee: number; net: number } | null {
  if (!isXofAmount(amount)) return null
  const fee = commissionFor(amount)
  const net = netAfterCommission(amount)
  // 8/100 = 2/25; integer quotient and remainder avoid unsafe multiplication.
  const quotient = Math.floor(amount / 25)
  const remainder = amount % 25
  const exactFee = quotient * 2 + Math.round(remainder * 2 / 25)
  if (fee !== exactFee || !isXofAmount(fee) || !isXofAmount(net) || fee > amount || net !== amount - fee) return null
  return { fee, net }
}

/** Preserve every source amount; never repair mismatches or subtract commission from gross. */
export function adaptBalance(input: unknown): WalletBalance {
  const result = validateOrganizerBalance(input)
  if (!result.ok) return { state: 'unavailable', message: 'Solde indisponible.' }
  const { revenue_total, paid_out, locked, available } = result.value
  const reconciled = paid_out <= revenue_total &&
    locked <= revenue_total - paid_out &&
    available === revenue_total - paid_out - locked
  const derived = reconciled ? estimate(available) : null
  return { state: 'available', value: {
    currency: 'XOF', basis: 'gross', grossRevenue: revenue_total,
    grossWithdrawn: paid_out, grossReserved: locked, grossAvailable: available,
    estimatedWithdrawalFee: derived?.fee ?? null,
    estimatedWithdrawalNet: derived?.net ?? null,
    reconciled,
  } }
}

/** Never return a full phone number, account number or bank holder name. */
export function maskDestination(request: Pick<PayoutRequest, 'method' | 'phone_number' | 'bank_details'>): string | null {
  const raw = request.method === 'bank_transfer' ? request.bank_details?.account : request.phone_number
  if (typeof raw !== 'string') return null
  const compact = raw.replace(/[\s()+.-]/g, '')
  const valid = request.method === 'bank_transfer' ? /^[a-z0-9]+$/i.test(compact) : /^\d+$/.test(compact)
  if (!valid || compact.length <= 4) return null
  return '•••• ' + compact.slice(-4)
}

/** Estimates are based on current commission, not proof of historical net settlement. */
export function adaptPayout(input: unknown): WalletPayoutView | null {
  const result = validatePayoutRequest(input)
  if (!result.ok) return null
  const request = result.value
  const derived = estimate(request.amount)
  return {
    id: request.id, grossAmount: request.amount,
    estimatedCommission: derived?.fee ?? null, estimatedNet: derived?.net ?? null,
    method: request.method, status: request.status,
    maskedDestination: maskDestination(request),
    createdAt: request.created_at, reviewedAt: request.reviewed_at, paidAt: request.paid_at,
    note: request.admin_note,
  }
}
