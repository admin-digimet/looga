const { test } = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('fs'),
  ts = require('typescript'),
  sharp = require('sharp')
const root = 'looga-dashboard/'
function load(file, modules = {}) {
  const m = { exports: {} }
  const code = ts.transpileModule(fs.readFileSync(root + file + '.ts', 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText
  new Function('module', 'exports', 'require', code)(m, m.exports, (key) => modules[key] || require(key))
  return m.exports
}
const fields = load('lib/dashboard/personal'),
  media = load('lib/org07-media')
const { names, phoneNumber, validEmail, passwordChecks } = fields
test('historical name not split; composed names and accents', () =>
  assert.equal(names(' N’Dri ', 'Anne-Marie  Lou', '').given, 'Anne-Marie Lou'))
test('empty name refused', () => assert.equal(names(' ', 'Test', ''), null))
test('impossible date refused', () => assert.equal(names('A', 'B', '2025-02-29'), null))
test('future date refused', () => assert.equal(names('A', 'B', '2099-10-10'), null))
test('leap date accepted', () => assert(names('A', 'B', '2000-02-29')))
test('markup rejected', () => assert.equal(names('A', '<b>B</b>', ''), null))
test('ten digits +225', () => assert.equal(phoneNumber('01 02 03 04 05'), '+2250102030405'))
test('foreign E164', () => assert.equal(phoneNumber('+33123456789'), '+33123456789'))
test('invalid phone', () => assert.equal(phoneNumber('+2251234'), null))
test('email format', () => assert(!validEmail('bad@') && validEmail('sample@example.invalid')))
test('password rules', () =>
  assert(
    !passwordChecks('abcdef').every(Boolean) &&
      passwordChecks('Aa!1' + crypto.randomUUID()).every(Boolean),
  ))
for (const format of ['jpeg', 'png', 'webp'])
  test('private crop and EXIF removal ' + format, async () => {
    const buffer = await sharp({ create: { width: 105, height: 75, channels: 3, background: 'orange' } })
      .withMetadata()
      .toFormat(format)
      .toBuffer()
    const output = await media.prepare(
      new File([buffer], 'test', { type: 'image/' + format }),
      'logo',
      90,
    )
    const m = await sharp(output.bytes).metadata()
    assert.equal(m.width, m.height)
    assert.equal(m.format, 'webp')
    assert(!m.exif)
  })
test('invalid file refused', () =>
  assert.rejects(media.prepare(new File(['oops'], 'test', { type: 'image/png' }), 'logo')))
test('large file refused', () =>
  assert.rejects(
    media.prepare(new File([Buffer.alloc(5242881)], 'test', { type: 'image/png' }), 'logo'),
  ))
function adapter() {
  const user = {
    id: crypto.randomUUID(),
    email: 'user@example.invalid',
    email_confirmed_at: '2026-01-01',
    new_phone: '2250000000000',
  }
  const saved = { revision: 'v1', photo: null },
    files = new Set(),
    origin = 'https://lab.invalid',
    audit = []
  const config = { sms: true, mail: true, valid: true, active: true }
  const ctx = {
    contact: async (revision, number) => ({ data: { ...saved, revision: crypto.randomUUID() } }),
    user,
    saved,
    path: (key) => user.id + '/' + key + '.webp',
    storage: {
      upload: async (key, data, o) => {
        assert(key.startsWith(user.id + '/'))
        assert.equal(o.upsert, false)
        if (config.network) return { error: true }
        files.add(key)
        return {}
      },
      remove: async (keys) => keys.forEach((k) => files.delete(k)),
    },
    profile: async (op, x) =>
      op === 'limit'
        ? { data: !config.limit }
        : config.stale
          ? { error: { code: 'P0001' } }
          : { data: Object.assign(saved, x, { revision: crypto.randomUUID() }) },
    security: async (op) => {
      audit.push(op)
      return { data: op === 'review' ? ['owner', 'balance'] : true }
    },
    db: {
      auth: {
        updateUser: async () => ({ error: config.used ? { code: 'email_exists' } : null }),
        resend: async () => ({}),
        verifyOtp: async () =>
          config.expired
            ? { error: true }
            : { data: { user: { ...user, phone_confirmed_at: '2026-01-01', phone: user.new_phone } } },
        signOut: async (o) => {
          assert.equal(o.scope, 'others')
          return { error: config.rejected }
        },
      },
    },
  }
  const route = load('app/api/account/route', {
    '@/lib/dashboard/personal': fields,
    '@/lib/org07-media': media,
    '@/lib/team-server': { reply: (data, status = 200) => ({ data, status }) },
    '@/lib/personal-server': Object.assign(config, {
      recent: async () => config.valid,
      personalContext: async () => (config.active ? ctx : null),
    }),
  })
  async function call(action, x = {}, from = origin) {
    const f = new FormData()
    for (const [k, v] of Object.entries({ action, ...x })) f.set(k, v)
    return route.POST({
      headers: new Headers({ 'content-length': '2000', origin: from, 'X-ACC01': '1' }),
      nextUrl: new URL(origin),
      formData: async () => f,
    })
  }
  return { call, user, saved, config, audit, files }
}
const mock = (name, fn) => test('simulation ' + name, () => fn(adapter()))
mock('anonymous', async ({ call, config }) => {
  config.active = false
  assert.equal((await call('save')).status, 403)
})
mock('foreign origin', async ({ call }) =>
  assert.equal((await call('save', {}, 'https://other.invalid')).status, 403),
)
for (const key of ['role', 'actor', 'permissions', 'avatar_url'])
  mock('reject ' + key, async ({ call }) =>
    assert.equal((await call('save', { [key]: 'invalid' })).status, 422),
  )
mock('photos replace remove compensate', async ({ call, saved, files, config }) => {
  const photo = new File([fs.readFileSync('tests/org07/specimen.png')], 'test', { type: 'image/png' })
  const upload = () => call('save', { revision: saved.revision, photo })
  assert.equal((await upload()).status, 200)
  const before = saved.photo
  config.network = true
  assert.equal((await upload()).status, 503)
  config.network = false
  config.stale = true
  assert.equal((await upload()).status, 409)
  config.stale = false
  assert.equal(saved.photo, before)
  assert.equal(files.size, 1)
  assert.equal((await upload()).status, 200)
  assert.notEqual(saved.photo, before)
  await call('save', { revision: saved.revision, photo: 'remove' })
  assert.equal(files.size, 0)
})
mock('rate', async ({ config, call }) => {
  config.limit = true
  assert.equal((await call('email')).status, 429)
})
mock('email pending and duplicate same response', async ({ call, config }) => {
  const x = { address: 'new@example.invalid' },
    a = await call('email', x)
  config.used = true
  assert.deepEqual(await call('email', x), a)
  assert.match(a.data.message, /confirmations/)
})
mock('email resend', async ({ user, call }) => {
  user.new_email = 'change@example.invalid'
  assert.equal((await call('resend')).status, 200)
})
mock('sms provider disabled', async ({ call, config }) => {
  config.sms = false
  assert.equal((await call('phone')).status, 403)
})
mock('request and resend OTP', async ({ call }) => {
  assert.equal((await call('phone', { number: '0000000000' })).status, 200)
  assert.equal((await call('retryPhone')).status, 200)
})
mock('expired OTP', async ({ call, config }) => {
  config.expired = true
  assert.equal((await call('verify', { token: '000000' })).status, 422)
})
mock('invalid OTP', async ({ call }) => assert.equal((await call('verify', { token: 'x' })).status, 422))
mock('verified OTP', async ({ call }) =>
  assert.equal((await call('verify', { token: '000000' })).status, 200),
)
mock('current password refused', async ({ config, call }) => {
  config.valid = false
  assert.equal((await call('revoke')).status, 403)
})
mock('revocation failed', async ({ config, call }) => {
  config.rejected = true
  assert.equal((await call('revoke')).status, 503)
})
mock('password confirmation and reuse', async ({ call }) => {
  const password = 'Aa1!' + crypto.randomUUID()
  assert.equal((await call('password', { password, confirmation: 'different' })).status, 422)
  assert.equal(
    (await call('password', { password, current: password, confirmation: password })).status,
    422,
  )
})
mock('password changed', async ({ call, audit }) => {
  const password = 'Aa1!' + crypto.randomUUID()
  assert.equal((await call('password', { password, confirmation: password })).status, 200)
  assert.deepEqual(audit, ['password'])
})
mock('permanent closure closed', async ({ call }) => {
  assert.equal((await call('delete', { phrase: 'SUPPRIMER' })).status, 403)
  assert.equal((await call('review')).data.eligible, false)
})
mock('private contact without SMS', async ({call, config})=>{
  // No password, Auth phone change or OTP involved.
  const result=await call('contact',{number:'0000000001',revision:'v1'})
  assert.equal(result.status,200)
  assert.equal(result.data.number,'+2250000000001')
  assert.notEqual(result.data.profile.revision,'v1')
})
mock('private contact rejects stale revision, invalid phone and alternate identity', async ({call})=>{
  const data={number:'0000000001',revision:'v1'}
  assert.equal((await call('contact',{...data,revision:'stale'})).status,409)
  assert.equal((await call('contact',{...data,number:'+2251'})).status,422)
  assert.equal((await call('contact',{...data,actor:'other'})).status,422)
})
