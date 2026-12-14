import { aggregateConfirmedParticipants, csvCell, csvSafeText } from './live-participants'
import { estimateReservationMoney } from './command-center/selectors'
import { ratio } from './metrics'
import type { StatsPeriod } from './statistics-model'

export type LiveSale = {
  id: string
  user_id: string | null
  reservation_id: string | null
  purchased_at: string | null
  quantity: number
  total_price: number
  ticket_type_id: string
}
export type LiveSales = {
  rows: LiveSale[]
  sold: number
  gross: number
  byType: Map<string, { sold: number; gross: number }>
}

export type Control = { id: string; status: string; scanned_at: string | null }

type Category = {
  id: string
  name: string
  stock_total: number
  stock_remaining: number
  is_active: boolean
  price: number
}
const dayMs = 86400000
// Africa/Abidjan has UTC offset zero for the entire supported sales history.
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function instant(value: string | null, now: number) {
  const ms = value && /T.*(Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN
  return Number.isFinite(ms) && ms <= now ? ms : null
}
const counts = () => ({ total: 0, valid: 0, invalid: 0, already_used: 0, other: 0 })
function addControl(c: ReturnType<typeof counts>, status: string) {
  c.total++
  c[status === 'valid' || status === 'invalid' || status === 'already_used' ? status : 'other']++
}
const average = (gross: number, n: number) => (n ? gross / n : null)
const stock = (n: number) => Number.isSafeInteger(n) && n >= 0
export function inventory(types: Category[], sales: LiveSales | null) {
  const missing = new Set(sales?.byType.keys())
  let capacity = 0,
    available = 0,
    activeSold = 0
  const categories = types.map((t) => {
    missing.delete(t.id)
    const { sold, gross } = sales?.byType.get(t.id) ?? { sold: 0, gross: 0 }
    if (t.is_active) {
      capacity += t.stock_total
      available += t.stock_remaining
      activeSold += sold
    }
    return {
      ...t,
      sold,
      revenue: gross,
      fill_percent: ratio(sold, t.stock_total),
      mismatch:
        !stock(t.stock_total) || !stock(t.stock_remaining) || sold + t.stock_remaining !== t.stock_total,
      seatShare: sales ? ratio(sold, sales.sold) : null,
      grossShare: sales ? ratio(gross, sales.gross) : null,
      average: average(gross, sold),
    }
  })
  for (const id of missing) {
    const { sold, gross } = sales!.byType.get(id)!
    categories.push({
      id,
      name: 'Catégorie inconnue',
      is_active: false,
      price: 0,
      stock_total: 0,
      stock_remaining: 0,
      sold,
      revenue: gross,
      fill_percent: null,
      mismatch: true,
      seatShare: ratio(sold, sales!.sold),
      grossShare: ratio(gross, sales!.gross),
      average: average(gross, sold),
    })
  }
  const known =
    types.every(
      (t) => typeof t.is_active === 'boolean' && stock(t.stock_total) && stock(t.stock_remaining),
    ) &&
    stock(capacity) &&
    stock(available)
  return {
    categories,
    capacity: known ? capacity : null,
    available: known ? available : null,
    fill: known && sales ? ratio(activeSold, capacity) : null,
    mismatch: !known || categories.some((t) => t.mismatch),
    unknown: [...missing],
  }
}

export function liveReport(
  sales: LiveSales,
  types: Category[],
  controls: Control[] | null,
  closed: boolean,
  now = Date.now(),
) {
  const participants = aggregateConfirmedParticipants(sales.rows)!
  let free = 0,
    commission: number | null = 0
  const daily = new Map<string, { gross: number; reserved: number; reservations: number }>()
  const bookings = new Map<string, string>()
  const controlDays = new Map<string, number>()

  const scans = controls ? counts() : null
  let complete = true,
    scanComplete = !!controls
  let first = now,
    last = 0
  for (const r of sales.rows) {
    if (!r.total_price) free += r.quantity
    try {
      if (commission !== null)
        commission += estimateReservationMoney({
          unitPrice: r.total_price / r.quantity,
          quantity: r.quantity,
        }).organizerCommissionEstimate
    } catch {
      commission = null
    }
    const t = instant(r.purchased_at, now)
    if (t === null) {
      complete = false
      continue
    }
    first = Math.min(first, t)
    last = Math.max(last, t)
    const key = day(t),
      id = r.reservation_id || r.id
    const bucket = daily.get(key) ?? { gross: 0, reserved: 0, reservations: 0 }
    bucket.gross += r.total_price
    bucket.reserved += r.quantity
    daily.set(key, bucket)
    if (!bookings.has(id) || bookings.get(id)! > key) bookings.set(id, key)
  }
  for (const key of bookings.values()) daily.get(key)!.reservations++
  for (const r of controls ?? []) {
    addControl(scans!, r.status)
    const t = instant(r.scanned_at, now)
    if (t === null) {
      scanComplete = false
      continue
    }
    first = Math.min(first, t)
    last = Math.max(last, t)
    const key = day(t)
    controlDays.set(key, (controlDays.get(key) ?? 0) + 1)
  }
  const end = Date.parse(day(closed && last ? last : now))
  const start = Math.max(Date.parse(day(first)), end - 3659 * dayMs)
  const paid = sales.sold - free
  const global = {
    ...participants,
    gross: sales.gross,
    free,
    paid,
    commission,
    net: commission === null ? null : sales.gross - commission,
    average: average(sales.gross, sales.sold),
    averagePaid: average(sales.gross, paid),
  }
  function windowFor(period: StatsPeriod) {
    const from = period === 'all' ? start : end - (period === '7d' ? 6 : 29) * dayMs
    const days = []
    let cumulative = 0,
      reserved = 0,
      reservations = 0,
      total = 0
    for (let t = from; t <= end; t += dayMs) {
      const key = day(t),
        s = daily.get(key),
        c = controlDays.get(key) ?? 0
      cumulative += s?.gross ?? 0
      reserved += s?.reserved ?? 0
      reservations += s?.reservations ?? 0
      total += c
      days.push({
        day: key,
        gross: complete ? (s?.gross ?? 0) : null,
        cumulative: complete ? cumulative : null,
        reserved: complete ? (s?.reserved ?? 0) : null,
        reservations: complete ? (s?.reservations ?? 0) : null,
        checks: scanComplete ? c : null,
      })
    }
    const hourly = Array.from({ length: 24 }, (_, h) => ({
      hour: String(h).padStart(2, '0') + ' h',
      ...counts(),
    }))
    if (scanComplete)
      for (const r of controls!) {
        const t = Date.parse(r.scanned_at!)
        if (t >= from && t < end + dayMs) addControl(hourly[new Date(t).getUTCHours()], r.status)
      }
    return {
      period,
      from: day(from),
      to: day(end),
      limited: period === 'all' && first < start,
      days,
      sales: complete ? { gross: cumulative, reserved, reservations } : null,
      checks: scanComplete ? total : null,
      hourly: scanComplete ? hourly : null,
    }
  }
  return {
    closed,
    global,
    inventory: inventory(types, sales),
    scans,
    generated: new Date(now).toISOString(),
    periods: { '7d': windowFor('7d'), '30d': windowFor('30d'), all: windowFor('all') },
  }
}
export type Report = ReturnType<typeof liveReport>
export const definitions =
  'XOF · Ventes faciales des billets actuellement confirmés, hors frais acheteur (2 %), avant remboursements. Commission et net estimés, sans garantie de versement.'
export const dates =
  'Africa/Abidjan · Achat enregistré (purchased_at), premier achat par réservation, contrôles selon scanned_at. Reconstruction dynamique hors journal financier.'
export function statisticsCsv(report: Report, period: StatsPeriod) {
  const { global: g, inventory: i, scans: s } = report,
    p = report.periods[period]
  const rows: unknown[][] = [
    ['Généré le', report.generated],
    [
      'Situation',
      report.closed
        ? 'Bilan dynamique en lecture seule. En cas d’annulation, les montants ne sont pas nécessairement dus.'
        : 'Données dynamiques',
    ],
    ['Période', period, p.from, p.to, p.limited ? 'Limite de 3 660 jours' : ''],
    [definitions],
    [dates],
    [
      'Bilan global',
      'Brut',
      'Commission estimée 8 %',
      'Net estimé',
      'Places',
      'Réservations',
      'Acheteurs identifiés',
      'Gratuites',
      'Payantes',
      'Prix moyen',
      'Moyenne payante',
      'Capacité active',
      'Stock actif',
      'Remplissage actif %',
      'Admissions',
      'Écart de stock',
    ],
    [
      'Total',
      g.gross,
      g.commission,
      g.net,
      g.places,
      g.reservations,
      g.buyers,
      g.free,
      g.paid,
      g.average,
      g.averagePaid,
      i.capacity,
      i.available,
      i.fill,
      null,
      i.mismatch ? 'Oui' : 'Non',
    ],
    [
      'Catégorie globale',
      'Active',
      'Capacité',
      'Disponible',
      'Places',
      'Brut',
      'Remplissage %',
      'Part places %',
      'Part brut %',
      'Prix moyen',
      'Écart',
    ],
    ...i.categories.map((c) => [
      c.name,
      c.is_active ? 'Oui' : 'Non',
      i.unknown.includes(c.id) ? null : c.stock_total,
      i.unknown.includes(c.id) ? null : c.stock_remaining,
      c.sold,
      c.revenue,
      c.fill_percent,
      c.seatShare,
      c.grossShare,
      c.average,
      c.mismatch ? 'Oui' : 'Non',
    ]),
    ['Jour', 'Brut', 'Cumul période', 'Places', 'Réservations', 'Contrôles'],
    ...p.days.map((d) => [d.day, d.gross, d.cumulative, d.reserved, d.reservations, d.checks]),
    ['Contrôles', 'Total', 'Valides', 'Invalides', 'Répétés', 'Autres'],
    ['Global', s?.total, s?.valid, s?.invalid, s?.already_used, s?.other],
    ...(p.hourly?.map((h) => [h.hour, h.total, h.valid, h.invalid, h.already_used, h.other]) ?? [
      ['Heures indisponibles'],
    ]),
  ]
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((v) =>
            csvCell(typeof v === 'number' ? String(v).replace('.', ',') : csvSafeText(v ?? 'Indisponible')),
          )
          .join(';'),
      )
      .join('\r\n')
  )
}
