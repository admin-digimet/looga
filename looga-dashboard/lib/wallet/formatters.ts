import { isWalletTimestamp, isXofAmount } from './validation'

const amountFormatter = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })
const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Africa/Abidjan', day: '2-digit', month: 'short', year: 'numeric',
})
/** Missing/invalid is distinct from a real zero XOF. */
export function formatXof(amount: unknown): string {
  return isXofAmount(amount) ? amountFormatter.format(amount) + ' FCFA' : '—'
}
export function formatWalletDate(value: unknown): string {
  return isWalletTimestamp(value) ? dateFormatter.format(new Date(value)) : '—'
}
