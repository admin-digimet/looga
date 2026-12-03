import { PAYOUT_METHODS, PAYOUT_STATUSES } from './types'
import type { BankDetails, OrganizerBalance, PayoutMethod, PayoutRequest, PayoutStatus, PayoutsResponse } from './types'

export type ValidationCode = 'invalid_shape' | 'invalid_amount' | 'invalid_identifier' |
  'invalid_method' | 'invalid_status' | 'invalid_date' | 'invalid_text' | 'duplicate_id'
export interface ValidationIssue { path: string; code: ValidationCode }
export type ValidationResult<T> = { ok: true; value: T } | { ok: false; issue: ValidationIssue }

type RecordValue = Record<string, unknown>
const isRecord = (value: unknown): value is RecordValue =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const own = (record: RecordValue, key: string): unknown =>
  Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined
const fail = (path: string, code: ValidationCode): { ok: false; issue: ValidationIssue } =>
  ({ ok: false, issue: { path, code } })
const ok = <T>(value: T): { ok: true; value: T } => ({ ok: true, value })
const isTextOrNull = (value: unknown): value is string | null =>
  value === null || typeof value === 'string'
const isMethod = (value: unknown): value is PayoutMethod =>
  PAYOUT_METHODS.some(method => method === value)
const isStatus = (value: unknown): value is PayoutStatus =>
  PAYOUT_STATUSES.some(status => status === value)
export const isXofAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)

/** Require a timezone and reject impossible calendar dates. */
export function isWalletTimestamp(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(value)
  if (!parts || parts[0] !== value) return false
  const [year, month, day, hour, minute, second] = parts.slice(1, 7).map(Number)
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1] ||
      hour > 23 || minute > 59 || second > 59 ||
      (parts[7] !== undefined && (Number(parts[7]) > 23 || Number(parts[8]) > 59))) return false
  return Number.isFinite(Date.parse(value))
}

export function validateOrganizerBalance(input: unknown): ValidationResult<OrganizerBalance> {
  if (!isRecord(input)) return fail('balance', 'invalid_shape')
  const revenue_total = own(input, 'revenue_total')
  const paid_out = own(input, 'paid_out')
  const locked = own(input, 'locked')
  const available = own(input, 'available')
  if (!isXofAmount(revenue_total)) return fail('balance.revenue_total', 'invalid_amount')
  if (!isXofAmount(paid_out)) return fail('balance.paid_out', 'invalid_amount')
  if (!isXofAmount(locked)) return fail('balance.locked', 'invalid_amount')
  if (!isXofAmount(available)) return fail('balance.available', 'invalid_amount')
  // Preserve source values; reconciliation is a distinct lot.
  return ok({ revenue_total, paid_out, locked, available })
}
function validateBankDetails(input: unknown, path: string): ValidationResult<BankDetails | null> {
  if (input === null) return ok(null)
  if (!isRecord(input)) return fail(path, 'invalid_shape')
  const details: BankDetails = {}
  for (const key of ['holder', 'bank', 'account'] as const) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue
    const value = own(input, key)
    if (typeof value !== 'string') return fail(path + '.' + key, 'invalid_text')
    details[key] = value
  }
  return ok(details)
}
export function validatePayoutRequest(input: unknown, path = 'request'): ValidationResult<PayoutRequest> {
  if (!isRecord(input)) return fail(path, 'invalid_shape')
  const id = own(input, 'id')
  const amount = own(input, 'amount')
  const method = own(input, 'method')
  const status = own(input, 'status')
  const phone_number = own(input, 'phone_number')
  const admin_note = own(input, 'admin_note')
  const created_at = own(input, 'created_at')
  const reviewed_at = own(input, 'reviewed_at')
  const paid_at = own(input, 'paid_at')
  if (typeof id !== 'string' || id.length === 0 || id.trim() !== id) return fail(path + '.id', 'invalid_identifier')
  if (!isXofAmount(amount) || amount === 0) return fail(path + '.amount', 'invalid_amount')
  if (!isMethod(method)) return fail(path + '.method', 'invalid_method')
  if (!isStatus(status)) return fail(path + '.status', 'invalid_status')
  if (!isTextOrNull(phone_number)) return fail(path + '.phone_number', 'invalid_text')
  if (!isTextOrNull(admin_note)) return fail(path + '.admin_note', 'invalid_text')
  const bank = validateBankDetails(own(input, 'bank_details'), path + '.bank_details')
  if (!bank.ok) return bank
  if (!isWalletTimestamp(created_at)) return fail(path + '.created_at', 'invalid_date')
  if (reviewed_at !== null && !isWalletTimestamp(reviewed_at)) return fail(path + '.reviewed_at', 'invalid_date')
  if (paid_at !== null && !isWalletTimestamp(paid_at)) return fail(path + '.paid_at', 'invalid_date')
  return ok({ id, amount, method, phone_number, bank_details: bank.value, status, admin_note, reviewed_at, paid_at, created_at })
}
export function validatePayoutsResponse(input: unknown): ValidationResult<PayoutsResponse> {
  if (!isRecord(input)) return fail('response', 'invalid_shape')
  const balance = validateOrganizerBalance(own(input, 'balance'))
  if (!balance.ok) return balance
  const rawRequests = own(input, 'requests')
  if (!Array.isArray(rawRequests)) return fail('requests', 'invalid_shape')
  const requests: PayoutRequest[] = []
  const seen = new Set<string>()
  for (let index = 0; index < rawRequests.length; index++) {
    const result = validatePayoutRequest(rawRequests[index], 'requests[' + index + ']')
    if (!result.ok) return result
    if (seen.has(result.value.id)) return fail('requests[' + index + '].id', 'duplicate_id')
    seen.add(result.value.id)
    requests.push(result.value)
  }
  return ok({ balance: balance.value, requests })
}
