import type { WalletDataState } from './types'
import { isWalletTimestamp, isXofAmount } from './validation'
import { formatXof } from './formatters'

export const TRANSACTION_TYPES = ['ticket_sale','payout','refund','commission'] as const
export const TRANSACTION_STATUSES = ['completed','pending','failed','cancelled'] as const
export type TransactionType = typeof TRANSACTION_TYPES[number]
export type TransactionStatus = typeof TRANSACTION_STATUSES[number]
export type JournalRow = {
  key: string
  type: TransactionType
  status: TransactionStatus
  amount: number
  direction: 'in' | 'out'
  occurredAt: string
}
export type JournalDay = { date: string; rows: JournalRow[] }
export type JournalView =
  | { state: 'ready' | 'refreshing'; days: JournalDay[]; count: number }
  | { state: 'empty' | 'loading' | 'unavailable' | 'restricted' | 'invalid' }

export const transactionLabels: Record<TransactionType,string> = {
  ticket_sale:'Vente de billets',payout:'Reversement',refund:'Remboursement',commission:'Commission',
}
export const transactionStatuses: Record<TransactionStatus,string> = {
  completed:'Effectué',pending:'En attente',failed:'Échoué',cancelled:'Annulé',
}
const timeFormatter = new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Abidjan',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export function transactionTime(value: string) {
  return isWalletTimestamp(value) ? timeFormatter.format(new Date(value)) : '—'
}
export function journalAmount(row: JournalRow) {
  // A pending or failed operation is not a confirmed movement of funds.
  return (row.status === 'completed' ? row.direction === 'in' ? '+' : '−' : '') + formatXof(row.amount)
}
export function presentTransactions(state: WalletDataState): JournalView {
  if (state.state !== 'ready' && state.state !== 'refreshing') return {state:state.state}
  const data = state.state === 'ready' ? state.data : state.previous
  if (data.capabilities.transactionHistory === 'restricted') return {state:'restricted'}
  if (data.capabilities.transactionHistory !== 'available') return {state:'unavailable'}
  if (!isWalletTimestamp(data.fetchedAt) || !Array.isArray(data.transactions)) return {state:'invalid'}
  const seen = new Set<string>()
  const rows: JournalRow[] = []
  for (const raw of data.transactions) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id.length || raw.id.trim() !== raw.id ||
        raw.id.length > 256 || seen.has(raw.id) || !isXofAmount(raw.amount) || raw.amount === 0 ||
        !isWalletTimestamp(raw.occurredAt) || Date.parse(raw.occurredAt) > Date.parse(data.fetchedAt) ||
        !TRANSACTION_TYPES.includes(raw.type as TransactionType) || !TRANSACTION_STATUSES.includes(raw.status as TransactionStatus) ||
        raw.direction !== (raw.type === 'ticket_sale' ? 'in' : 'out')) return {state:'invalid'}
    seen.add(raw.id)
    // Never render source labels, IDs, event references, or arbitrary metadata.
    rows.push({key:raw.id,type:raw.type as TransactionType,status:raw.status as TransactionStatus,amount:raw.amount,direction:raw.direction,occurredAt:raw.occurredAt})
  }
  if (!rows.length) return {state:'empty'}
  rows.sort((a,b)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt) || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
  const days = new Map<string,JournalRow[]>()
  for (const row of rows) {
    const day = new Date(row.occurredAt).toISOString().slice(0,10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day.startsWith('0000')) return {state:'invalid'}
    const group = days.get(day) ?? []
    group.push(row)
    days.set(day,group)
  }
  return {state:state.state,days:Array.from(days,([date,rows])=>({date,rows})),count:rows.length}
}
