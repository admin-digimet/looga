// No external mail or hosted credentials. Exercise the shipped handlers and delivery adapter.
const test = require('node:test'),
  assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  ts = require('typescript'),
  fs = require('node:fs')
const origin = 'https://organizer.example.invalid',
  email = 'test@example.invalid'
function fixture({ config={}, mode = 'ok', role = 'organizer', ready = true } = {}) {
  const env = {
    LOOGA_INVITE_ORIGIN: origin,
    NEXT_PUBLIC_SUPABASE_URL: 'https://qkmfnrwqjmecpkgbjfjk.supabase.co',
    ...(ready
      ? {
          LOOGA_INVITE_FREE_MAIL: 'confirmed',
          LOOGA_INVITE_MAIL_KEY: crypto.randomUUID(),
          LOOGA_INVITE_FROM: 'lab@example.invalid',
        }
      : {}),
  }
  Object.assign(env,config)
  const uid = crypto.randomUUID(),
    id = crypto.randomUUID(),
    sid = crypto.randomUUID()
  const calls = [],
    emails = []
  const auth = {
    getUser: async () => ({ data: { user: { id: uid } } }),
    signOut: async () => {},
    signUp: async () => ({}),
    signInWithPassword: async () => ({
      data: {
        user: { id: uid, email, email_confirmed_at: mode === 'unconfirmed' ? null : 'confirmed' },
        session: {},
      },
    }),
  }
  const db = {
    auth,
    from: (table) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === 'profiles'
                ? { id: uid, role, is_active: true }
                : { id, user_id: uid, is_approved: true, is_suspended: false },
          }),
        }),
      }),
    }),
    rpc: async (fn, args) => {
      calls.push({ fn, args })
      if (fn === 'org05_issue') return { data: { id, dispatch: mode !== 'replay', delivery: 'sent' } }
      if (fn === 'org05_delivery') return { data: { email, organization: '<Test>', name: 'Test' } }
      if (fn === 'org05_session') return { data: { uid, sid } }
      if (fn === 'org05_accept') return { data: id }
      if (fn === 'org05_list') return { data: [] }
      if (fn === 'org05_cancel') return { data: { id, status: 'cancelled' } }
      throw Error()
    },
  }
  async function mail(url, options) {
    emails.push(JSON.parse(options.body))
    if (mode === 'network') throw Error()
    return Response.json({ id: 'accepted' }, { status: mode === 'error' ? 422 : 200 })
  }
  const cache = {}
  function load(p) {
    if (cache[p]) return cache[p]
    const out = {}
    const code = ts.transpileModule(fs.readFileSync(p + '.ts', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText
    new Function('exports', 'require', 'process', 'fetch', code)(
      out,
      (k) => {
        if (k === 'server-only') return {}
        if (k === 'next/server') return { NextResponse: Response }
        if (k === '@supabase/supabase-js' || k === '@/lib/supabase/server')
          return { createClient: () => db, createAdminClient: () => db }
        if (k.startsWith('@/')) return load(k.slice(2))
        return require(k)
      },
      { env },
      mail,
    )
    return (cache[p] = out)
  }
  const req = (body, site = origin) => ({
    headers: new Headers({
      Origin: site,
      'Content-Type': 'application/json',
      'Idempotency-Key': crypto.randomUUID(),
    }),
    nextUrl: new URL(origin),
    json: async () => body,
  })
  return {
    api: load('app/api/team/invitations/route'),
    activate: load('app/auth/agent/activate/route'),
    calls,
    emails,
    req,
    id,
  }
}
const body = { action: 'create', name: 'Test', email }
test('05 authorization, CSRF, list, strict input, cancellation and no privilege injection', async () => {
  const a = fixture({ role: 'staff' })
  assert.equal((await a.api.GET(a.req())).status, 403)
  const f = fixture()
  assert.equal((await f.api.GET(f.req())).status, 200)
  assert.equal((await f.api.POST(f.req(body, 'https://other.invalid'))).status, 403)
  assert.equal((await f.api.PATCH(f.req({ id: f.id, version: 1 }, 'https://other.invalid'))).status, 403)
  for (const extra of [
    { organizer_id: f.id },
    { role: 'admin' },
    { password: 'x' },
    { email: 'test@example.invalid,second@example.invalid' },
  ])
    assert.equal((await f.api.POST(f.req({ ...body, ...extra }))).status, 422)
  assert.equal((await f.api.PATCH(f.req({ id: f.id, version: 1 }))).status, 200)
  assert.equal(f.emails.length, 0)
})
for (const [mode, state] of [
  ['ok', 'sent'],
  ['network', 'unknown'],
  ['error', 'failed'],
  ['disabled', 'not_sent'],
  ['replay', 'sent'],
]) {
  test('24 delivery ' + mode, async () => {
    const f = fixture({ mode, ready: mode !== 'disabled' })
    const r = await f.api.POST(f.req(body)),
      data = await r.json()
    assert.equal(data.delivery, state)
    const sent = !['disabled', 'replay'].includes(mode)
    assert.equal(f.emails.length, sent ? 1 : 0)
    if (sent) {
      const token = f.emails[0].text.split('#')[1],
        digest = crypto.createHash('sha256').update(token).digest('hex')
      assert.match(token, /^[a-f0-9]{64}$/)
      assert.equal(f.calls[0].args.p_hash, digest)
      assert(!JSON.stringify(f.calls).includes(token))
      assert(!JSON.stringify(data).includes(token) && !JSON.stringify(data).includes(digest))
      assert(f.emails[0].html.includes('&lt;Test&gt;'))
      assert(!f.emails[0].html.includes('password'))
    }
  })
}
test('activation only after matching confirmed login and session, no organizer password', async () => {
  const token = crypto.randomBytes(32).toString('hex'),
    payload = { action: 'accept', token, email, password: crypto.randomUUID() + 'Aa!' }
  const f = fixture()
  const post = (b) => f.activate.POST(f.req(b))
  assert.equal((await post({ ...payload, email: 'other@example.invalid' })).status, 409)
  assert.equal((await post({ ...payload, role: 'admin' })).status, 422)
  assert.equal((await post({ ...payload, action: 'signup', password: 'weak' })).status, 422)
  assert.equal((await post({ ...payload, action: 'signup' })).status, 200)
  assert(!f.calls.some((c) => c.fn === 'org05_accept'))
  const u = fixture({ mode: 'unconfirmed' })
  assert.equal((await u.activate.POST(u.req(payload))).status, 403)
  assert.equal((await post(payload)).status, 200)
  assert.deepEqual(
    f.calls.slice(-2).map((c) => c.fn),
    ['org05_session', 'org05_accept'],
  )
  assert(!JSON.stringify(f.calls).includes(payload.password))
})

test('COR11 preview origin is deployment-bound, never inferred from the caller',async()=>{
 const config={LOOGA_INVITE_ORIGIN:'',VERCEL_ENV:'preview',VERCEL_URL:'looga-lab.vercel.app'}
 const f=fixture({config,ready:false})
 assert.equal((await f.api.POST(f.req(body))).status,403)
 const r=await f.api.POST(f.req(body,'https://looga-lab.vercel.app'))
 assert.equal(r.status,201)
 assert.equal((await r.json()).delivery,'not_sent')
 for(const url of ['https://pqecuknwvwgdjjemfyjk.supabase.co','https://unknown.invalid']){
  const u=fixture({config:{NEXT_PUBLIC_SUPABASE_URL:url},ready:false})
  assert.equal((await u.api.POST(u.req(body))).status,url.endsWith('.invalid')?403:201)
 }
})
