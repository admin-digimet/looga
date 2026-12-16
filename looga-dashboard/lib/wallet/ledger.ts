export type Amount = number | null
export type Entry = {
  id: string
  date: string
  type: 'Vente' | 'Reversement' | 'Remboursement'
  status: string
  event?: string
  eventId?: string
  quantity?: number
  gross?: number
  fee?: Amount
  net: Amount
}
export type Transfer = {
  id: string
  date: string
  amount: number
  method: string
  mask: string
  status: string
  paidAt: string | null
  reason?: string
}
export const statuses = ['En attente', 'En cours', 'Effectué', 'Refusé', 'Annulé', 'Incertain']
const checked = (n: number) => {
  if (!Number.isSafeInteger(n)) throw Error('XOF')
  return n
}
const positive = (n: number) => {
  if (checked(n) <= 0) throw Error('XOF')
  return n
}
function unique(ids: Set<string>, id: string, date: string) {
  if (!id || ids.has(id) || !Number.isFinite(Date.parse(date))) throw Error('Invalid entry')
  ids.add(id)
}
export type Sale = {
  id: string
  date: string
  event: string
  eventId: string
  quantity: number
  gross: number
  fee: Amount
}
export function ledger(sales: Sale[], payouts: Transfer[], refunds: Entry[] = [], complete = true) {
  const ids = new Set<string>(),
    entries: Entry[] = []
  let gross = 0,
    fees = 0,
    paid = 0,
    held = 0,
    adjustment = 0,
    known = true
  for (const sale of sales) {
    unique(ids, sale.id, sale.date)
    positive(sale.quantity)
    gross = checked(gross + positive(sale.gross))
    if (sale.fee === null) known = false
    else {
      if (checked(sale.fee) < 0 || sale.fee > sale.gross) throw Error('Fee')
      fees = checked(fees + sale.fee)
    }
    entries.push({
      ...sale,
      type: 'Vente',
      status: 'Confirmée',
      net: sale.fee === null ? null : sale.gross - sale.fee,
    })
  }
  for (const r of refunds) {
    unique(ids, r.id, r.date)
    if (r.type !== 'Remboursement' || r.net === null || r.net >= 0 || r.status !== 'Comptabilisé')
      throw Error('Invalid adjustment')
    adjustment = checked(adjustment + checked(r.net))
    entries.push(r)
  }
  for (const p of payouts) {
    unique(ids, p.id, p.date)
    positive(p.amount)
    if (!statuses.includes(p.status)) throw Error('Invalid status')
    if (p.status === 'Effectué') {
      if (!p.paidAt || !(Date.parse(p.paidAt) >= Date.parse(p.date))) throw Error('Missing confirmation')
      paid = checked(paid + p.amount)
      entries.push({ id: p.id, type: 'Reversement', date: p.paidAt, status: p.status, net: -p.amount })
    } else if (!['Refusé', 'Annulé'].includes(p.status)) held = checked(held + p.amount)
  }
  const net = complete && known ? checked(gross - fees + adjustment) : null
  const balance = net === null ? null : checked(net - paid - held)
  const anomaly = !complete || (balance !== null && balance < 0) || checked(paid + held) > gross
  return {
    summary: {
      gross: complete ? gross : null,
      fees: complete && known ? fees : null,
      net,
      paid,
      held,
      available: anomaly ? null : balance,
    },
    anomaly,
    entries,
    payouts,
  }
}
export type Snapshot = ReturnType<typeof ledger> & {
  scope: string
  uid: string
  org: string
  asOf: string
}
