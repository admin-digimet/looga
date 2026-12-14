const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  ts = require('typescript')
const root = path.resolve(__dirname, '../lib/events'),
  cache = new Map()
function load(name) {
  const file = path.resolve(root, name + '.ts')
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }
  cache.set(file, mod)
  const source = fs.readFileSync(file, 'utf8')
  new Function(
    'module',
    'exports',
    'require',
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(mod, mod.exports, (spec) => {
    assert.ok(spec.startsWith('.'))
    return load(path.relative(root, path.resolve(path.dirname(file), spec)))
  })
  return mod.exports
}
const { liveReport, statisticsCsv } = load('live-statistics')
const { loadLiveSales } = load('command-center/live-sales')
const now = Date.parse('2026-12-14T22:00:00Z')
const id = '12345678-1234-1234-1234-123456789abc'
const type = {
  id: 'a',
  event_id: id,
  name: ' =SUM(A1)',
  is_active: true,
  stock_total: 2,
  stock_remaining: 0,
  price: 900,
}
const row = {
  id: 'secret-ticket',
  user_id: 'secret-buyer',
  event_id: id,
  reservation_id: null,
  ticket_type_id: 'a',
  status: 'used',
  quantity: 3,
  total_price: 300,
  purchased_at: '2026-12-08T01:00:00+01:00',
}
const free = {
  ...row,
  id: 'b',
  status: 'valid',
  quantity: 1,
  total_price: 0,
  ticket_type_id: 'disabled',
  purchased_at: '2026-12-07T23:59:59Z',
}
const scans = ['valid', 'invalid', 'already_used', 'other'].map((status, i) => ({
  id: String(i),
  event_id: id,
  status,
  scanned_at: '2026-12-14T03:30:00Z',
}))
function db(rows, owner = 'org', user = true) {
  return {
    auth: { getUser: async () => ({ data: { user: user ? { id: 'me' } : null } }) },
    from(table) {
      let data = {
        tickets: rows,
        ticket_types: [type],
        ticket_scans: scans,
        organizers: [{ id: 'org', user_id: 'me' }],
        events: [{ id, organizer_id: owner, status: 'cancelled' }],
      }[table]
      const q = {
        select: () => q,
        order: () => q,
        eq(k, v) {
          data = data.filter((r) => r[k] === v)
          return q
        },
        in(k, vs) {
          data = data.filter((r) => vs.includes(r[k]))
          return q
        },
        gt(k, v) {
          data = data.filter((r) => r[k] > v)
          return q
        },
        range(a, b) {
          return { data: data.slice(a, b + 1), count: data.length }
        },
        maybeSingle: () => ({ data: data[0] }),
      }
      return q
    },
  }
}
const model = async (rows, controls = scans, closed = false) =>
  liveReport(
    await loadLiveSales(db(rows), id),
    [type, { ...type, id: 'disabled', is_active: false, stock_total: 1 }],
    controls,
    closed,
    now,
  )
test('ORG01/02 totals, historical prices, active inventory, dates and controls', async () => {
  const r = await model([
    row,
    free,
    { ...row, id: 'x', status: 'pending' },
    { ...row, id: 'y', status: 'cancelled' },
  ])
  assert.deepEqual(r.global, {
    gross: 300,
    paid: 3,
    free: 1,
    places: 4,
    reservations: 2,
    buyers: 1,
    admissions: null,
    average: 75,
    averagePaid: 100,
    commission: 24,
    net: 276,
  })
  assert.equal(r.inventory.fill, 150)
  assert.equal(r.inventory.mismatch, true)
  assert.equal(
    r.inventory.categories.reduce((s, c) => s + c.revenue, 0),
    300,
  )
  assert.deepEqual(r.scans, { total: 4, valid: 1, invalid: 1, already_used: 1, other: 1 })
  assert.equal(r.periods['7d'].hourly[3].total, 4)
  assert.equal(r.periods['7d'].sales.reserved, 3)
  assert.equal(r.periods['30d'].sales.reserved, 4)
  assert.equal(r.periods.all.days.at(-1).cumulative, 300)
  assert.equal(r.periods['30d'].days.length, 30)
})
test('closed periods, empty, free, grouped bookings, partial history and unknown category', async () => {
  assert.equal((await model([], [])).periods.all.sales.gross, 0)
  assert.equal((await model([free], [], true)).periods['7d'].to, '2026-12-07')
  assert.equal((await model([free])).global.averagePaid, null)
  const grouped = await model([row, free].map((r) => ({ ...r, reservation_id: 'same' })))
  assert.equal(grouped.global.reservations, 1)
  assert.equal(grouped.periods.all.sales.reservations, 1)
  const partial = await model([{ ...row, purchased_at: null, ticket_type_id: 'missing' }], null)
  assert.equal(partial.periods.all.sales, null)
  assert.equal(partial.scans, null)
  assert.equal(partial.inventory.categories.at(-1).revenue, 300)
  assert.equal((await model([row], [{ ...scans[0], scanned_at: null }])).periods.all.checks, null)
  assert.equal((await model([{ ...row, total_price: 21 }])).global.commission, 3)
  assert.equal((await model([{ ...row, total_price: 22 }])).global.commission, null)
})
test('cursor, duplicate and changing counts fail closed', async () => {
  const rows = Array.from({ length: 1005 }, (_, i) => ({ ...row, id: String(i).padStart(5, '0') }))
  assert.equal((await loadLiveSales(db(rows), id)).sold, 3015)
  assert.equal(await loadLiveSales(db([row, row]), id), null)
  const changing = db(rows),
    from = changing.from
  let calls = 0
  changing.from = (t) => {
    if (++calls === 2) rows.pop()
    return from(t)
  }
  assert.equal(await loadLiveSales(changing, id), null)
})
test('owner-only private CSV and JSON, strict parameters and neutralized spreadsheet fields', async () => {
  const source = fs.readFileSync(path.resolve(root, '../../app/api/events/[id]/stats/route.ts'), 'utf8')
  const mod = { exports: {} }
  let database
  new Function(
    'module',
    'exports',
    'require',
    ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(mod, mod.exports, (s) =>
    s === 'next/server'
      ? { NextResponse: Response }
      : s.endsWith('/server')
        ? { createClient: async () => database }
        : s.endsWith('event-time')
          ? {}
          : load(s.replace('@/lib/events/', '')),
  )
  const call = async (d, q = 'export=csv') => {
    database = d
    const res = await mod.exports.GET(
      { nextUrl: new URL('https://test.invalid/?' + q) },
      { params: Promise.resolve({ id }) },
    )
    assert.match(res.headers.get('cache-control'), /private, no-store/)
    return res
  }
  assert.equal((await call(db([], null, false))).status, 401)
  for (const q of ['', 'export=csv']) assert.equal((await call(db([], 'other'), q)).status, 404)
  assert.equal((await call(db([]), 'period=7d&period=all')).status, 400)
  const res = await call(db([row]))
  assert.equal(res.status, 200)
  const bytes = Buffer.from(await res.arrayBuffer())
  assert.equal(bytes.subarray(0, 3).toString('hex'), 'efbbbf')
  assert.match(bytes.toString(), /"'=SUM/)
  assert.doesNotMatch(bytes.toString(), /secret-/)
  assert.equal((await (await call(db([row]), 'period=7d')).json()).series.days.length, 7)
})
