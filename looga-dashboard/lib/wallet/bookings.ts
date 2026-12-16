import { ledger, type Sale, type Transfer } from './ledger'
import { quoteTicket as salesQuote } from '../dashboard/kpis'
type Payment = {
  id: string
  user_id: string
  amount: number
  status: string
  confirmed_at: string | null
  transaction_ref: string
  genius_reference: string
}
type Ticket = {
  id: string
  user_id: string
  event_id: string
  events: { organizer_id: string; title: string }
  quantity: number
  total_price: number
  status: string
  payment_ref: string
  reservation_id: string
  payments: Payment | Payment[] | null
}
type RequestRow = {
  organizer_id: string
  id: string
  method: string
  phone_number: string | null
  status: string
  amount: number
  paid_at: string | null
  created_at: string
}
const methods: Record<string, string> = {
  wave: 'Wave',
  orange_money: 'Orange Money',
  mtn_momo: 'MTN MoMo',
  moov_money: 'Moov Money',
  bank_transfer: 'Virement bancaire',
}
export function bookings(org: string, tickets: Ticket[], requests: RequestRow[]) {
  const sales: Sale[] = []
  let complete = true
  for (const t of tickets) {
    if (t.events.organizer_id !== org) throw Error('Scope')
    if (!Number.isSafeInteger(t.total_price) || t.total_price < 0) throw Error('Invalid price')
    const rows = Array.isArray(t.payments) ? t.payments : t.payments ? [t.payments] : []
    if (t.total_price === 0 && !rows.length) continue
    if (rows.length > 1) throw Error('Ambiguous payment')
    const p = rows[0]
    if (!p || p.status !== 'success') {
      if (
        ['valid', 'used', 'refunded'].includes(t.status) ||
        p?.confirmed_at ||
        p?.status === 'refunded'
      )
        complete = false
      continue
    }
    if (
      !t.user_id ||
      p.user_id !== t.user_id ||
      !['valid', 'used'].includes(t.status) ||
      !p.confirmed_at ||
      !t.reservation_id ||
      p.transaction_ref !== t.reservation_id ||
      !t.payment_ref ||
      t.payment_ref !== p.genius_reference ||
      !Number.isSafeInteger(t.total_price) ||
      t.total_price <= 0 ||
      p.amount !== salesQuote(t.total_price, 1).customerTotal
    ) {
      complete = false
      continue
    }
    sales.push({
      id: p.id,
      event: t.events.title,
      eventId: t.event_id,
      date: p.confirmed_at,
      gross: t.total_price,
      quantity: t.quantity,
      fee: null,
    })
  }
  const payouts = requests.map((p): Transfer => {
    if (p.organizer_id !== org) throw Error('Scope')
    const digits = p.phone_number?.replace(/[ +()-]/g, '') ?? ''
    const status = p.paid_at
      ? p.status === 'paid'
        ? 'Effectué'
        : 'Incertain'
      : p.status === 'pending'
        ? 'En attente'
        : p.status === 'approved'
          ? 'En cours'
          : p.status === 'rejected'
            ? 'Refusé'
            : 'Incertain'
    return {
      id: p.id,
      date: p.created_at,
      paidAt: p.paid_at,
      status,
      amount: p.amount,
      method: Object.hasOwn(methods, p.method) ? methods[p.method] : 'Autre',
      mask: /^\d{8,13}$/.test(digits) ? '•••• ' + digits.slice(-4) : '—',
    }
  })
  return ledger(sales, payouts, [], complete)
}
