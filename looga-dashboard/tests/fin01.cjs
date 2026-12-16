const test = require('node:test'),
  assert = require('node:assert/strict'),
  path = require('path'),
  fs = require('fs'),
  ts = require('typescript')
const base = path.resolve(__dirname, '..')
function load(file, mocks = {}, cache = new Map()) {
  const name = path.resolve(base, file)
  if (cache.has(name)) return cache.get(name)
  const out = {}
  cache.set(name, out)
  const js = ts.transpileModule(fs.readFileSync(name + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText
  new Function('exports', 'require', js)(
    out,
    (k) =>
      mocks[k] ??
      (k.startsWith('@/')
        ? load(k.slice(2), mocks, cache)
        : k.startsWith('.')
          ? load(path.resolve(path.dirname(name), k), mocks, cache)
          : require(k)),
  )
  return out
}
const { ledger } = load('lib/wallet/ledger'),
  { bookings } = load('lib/wallet/bookings'),
  { quoteTicket: salesQuote } = load('lib/dashboard/kpis')
const date = '2026-01-01T00:00:00Z',
  sale = { id: 'sale', event: 'A', eventId: 'a', date, gross: 1000000, quantity: 100, fee: 80000 }
const transfer = (status, amount = 50000) => ({
  id: status,
  status,
  date,
  amount,
  paidAt: status === 'Effectué' ? date : null,
})
const payment = {
  user_id: 'buyer',
  id: 'payment',
  amount: 10200,
  status: 'success',
  confirmed_at: date,
  transaction_ref: 'ref',
  genius_reference: 'provider',
}
const ticket = {
  user_id: 'buyer',
  id: 't',
  events: { title: 'A', organizer_id: 'org' },
  event_id: 'a',
  status: 'valid',
  total_price: 10000,
  quantity: 1,
  reservation_id: 'ref',
  payment_ref: 'provider',
  payments: payment,
}
test('FIN01 no sales, free, pending, expired and failed', () => {
  assert.equal(bookings('org', [], []).summary.available, 0)
  for (const status of ['pending', 'expired', 'failed'])
    assert.equal(bookings('org', [{ ...ticket, status, payments: { status } }], []).summary.gross, 0)
  assert.equal(bookings('org', [{ ...ticket, total_price: 0, payments: null }], []).entries.length, 0)
})
test('FIN01 recorded payment excludes buyer fee, missing commission unavailable', () => {
  assert.deepEqual(salesQuote(10000, 1), {
    gross: 10000,
    organizerFee: 800,
    customerTotal: 10200,
    net: 9200,
  })
  const a = bookings('org', [ticket], [])
  assert.equal(a.summary.gross, 10000)
  assert.equal(a.summary.available, null)
  assert.equal(a.summary.net, null)
  for (const payments of [
    null,
    { ...payment, user_id: 'different' },
    { ...payment, status: 'failed' },
    { ...payment, confirmed_at: null },
    { ...payment, amount: 10000 },
    { ...payment, transaction_ref: 'other' },
  ])
    assert.equal(bookings('org', [{ ...ticket, payments }], []).summary.gross, null)
})
test('FIN01 reference 670000 and confirmed transfer once', () => {
  const result = ledger([sale], [transfer('En attente'), transfer('Effectué', 200000)])
  assert.deepEqual(result.summary, {
    gross: 1000000,
    fees: 80000,
    net: 920000,
    held: 50000,
    paid: 200000,
    available: 670000,
  })
  assert.equal(result.entries.length, 2)
})
test('FIN01 historical commission, multiple events, adjustment counted once', () => {
  const a = ledger(
    [sale, { ...sale, id: 'other', eventId: 'b', fee: 100000 }],
    [],
    [{ id: 'refund', type: 'Remboursement', net: -10000, status: 'Comptabilisé', date }],
  )
  assert.equal(a.summary.net, 1810000)
  assert.throws(() => ledger([sale, sale], []))
  assert.throws(() => ledger([sale], [transfer('Effectué'), transfer('Effectué')]))
})
for (const status of ['En attente', 'En cours', 'Incertain', 'Annulé', 'Refusé'])
  test('FIN01 ' + status, () => {
    assert.equal(
      ledger([sale], [transfer(status)]).summary.available,
      ['Annulé', 'Refusé'].includes(status) ? 920000 : 870000,
    )
  })
test('FIN01 anomaly and integer enforcement', () => {
  const a = ledger([sale], [transfer('En cours', 960000)])
  assert.equal(a.anomaly, true)
  assert.equal(a.summary.available, null)
  for (const gross of [1.1, -1, 2 ** 54, NaN]) assert.throws(() => ledger([{ ...sale, gross }], []))
})
test('FIN01 masked destination and no private note, scope enforcement', () => {
  const row = {
    id: 'id',
    amount: 10000,
    method: 'wave',
    phone_number: '0000000000',
    organizer_id: 'org',
    created_at: date,
    status: 'paid',
    admin_note: 'PRIVATE',
  }
  const r = bookings('org', [], [row])
  assert.equal(r.payouts[0].status, 'Incertain')
  assert.equal(r.summary.held, 10000)
  assert.doesNotMatch(JSON.stringify(r), /0000000000|PRIVATE/)
  assert.throws(() => bookings('other', [ticket], []))
  assert.throws(() => bookings('other', [], [row]))
})
test('FIN01 CSV and Excel escape formulas and XML', () => {
  const { statement } = load('lib/wallet/statement-export')
  for (const event of ['=NOW()', ' +A1', '@SUM', '-1', '\t=1']) {
    const rows = ledger([{ ...sale, event }], []).entries
    for (const excel of [true, false]) assert.match(statement(rows, excel), /'\s*[=+@-]/)
  }
  assert.match(statement([{ ...sale, event: '<e>&' }], true), /&lt;e&gt;&amp;/)
})
function routes({
  uid = 'user',
  role = 'organizer',
  suspended = false,
  owner = 'user',
  foreign = false,
} = {}) {
  const tables = {
    profiles: { id: uid, role, is_active: true },
    organizers: { id: 'org', user_id: owner, is_approved: true, is_suspended: suspended },
    tickets: [{ ...ticket, events: { ...ticket.events, organizer_id: foreign ? 'other' : 'org' } }],
    payout_requests: [],
  }
  const db = {
    auth: {
      getUser: () => ({ data: { user: uid ? { id: uid } : null } }),
      getClaims: () => ({ data: { claims: { session_id: 'session', sub: uid } } }),
    },
    from(key) {
      const data = tables[key],
        query = {
          select: () => query,
          eq: () => query,
          neq: () => query,
          order: () => query,
          range: () => query,
          abortSignal: () => ({ data, count: data.length }),
          maybeSingle: () => ({ data }),
        }
      return query
    },
  }
  return load('app/api/payouts/route', {
    '@/lib/supabase/server': { createClient: () => db, createAdminClient: () => db },
  })
}
test('FIN01 actual handlers with synthetic auth and database adapters', async () => {
  for (const [params, status] of [
    [{ uid: null }, 401],
    [{ role: 'staff' }, 403],
    [{ suspended: true }, 403],
    [{ owner: 'other' }, 403],
    [{ foreign: true }, 503],
    [{}, 200],
  ]) {
    const response = await routes(params).GET()
    assert.equal(response.status, status)
    assert.match(response.headers.get('Cache-Control'), /no-store/)
    if (status === 200) assert.equal((await response.json()).summary.gross, 10000)
  }
})
test('FIN01 direct authorized POST and Back Office PATCH remain closed', async () => {
  const req = new Request('http://localhost/api/payouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 1000, method: 'wave', phone_number: '0000000000' }),
  })
  assert.equal((await routes().POST(req)).status, 409)
  const admin = load('../back-office/app/api/admin/payouts/[id]/route', {
    '@/lib/api/admin-guard': { requireAdmin: async () => ({}) },
  })
  assert.equal((await admin.PATCH()).status, 409)
})
