// Exercise actual route handlers and guards against in-memory Auth, Storage and RPC adapters.
const fs = require('fs'),
  ts = require('typescript'),
  path = require('path'),
  assert = require('node:assert/strict')
const id = crypto.randomUUID(),
  uid = crypto.randomUUID(),
  origin = 'https://lab.invalid'
let role = 'organizer',
  aal = 'aal2',
  user = uid,
  version = 1,
  org = { id, user_id: uid, is_suspended: false, is_approved: true },
  data = { id, kind: 'solo', version: '1', name: 'Studio' },
  reject = false
const files = new Set()
const admin = {
  storage: {
    from(bucket) {
      const base = origin + '/' + bucket + '/'
      return {
        async upload(key, bytes, options) {
          assert.equal(options.upsert, false)
          assert(key.startsWith(id + '/'))
          files.add(key)
          return {}
        },
        getPublicUrl(key) {
          return { data: { publicUrl: base + key } }
        },
        async remove(keys) {
          keys.forEach((k) => files.delete(k))
        },
        async createSignedUrl(key, ttl) {
          assert.equal(ttl, 45)
          return { data: { signedUrl: base + 'temporary' } }
        },
      }
    },
  },
  async rpc(name, { p_actor, p_action, p_input: x }) {
    assert.equal(name, 'org07_manage')
    assert.equal(p_actor, uid)
    if (p_action === 'queue') return { data: { rows: [] } }
    if (p_action === 'file') return { data: id + '/synthetic.png' }
    assert.equal(x.id, id)
    if (p_action === 'read') return { data }
    if (reject) return { error: { code: 'P0001' } }
    data = { ...data, ...x, version: String(++version) }
    return { data }
  },
}
const db = {
  auth: {
    getUser: async () => ({ data: { user: user ? { id: user } : null } }),
    mfa: { getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: aal } }) },
  },
  from(table) {
    const row = table === 'profiles' ? { role, is_active: true, id: uid } : org
    return {
      select() {
        return this
      },
      eq() {
        return this
      },
      single: async () => ({ data: row }),
      maybeSingle: async () => ({ data: row }),
    }
  },
}
function load(root, file, cache = {}) {
  const full = path.resolve(file)
  if (cache[full]) return cache[full]
  const m = { exports: {} }
  const src = ts.transpileModule(fs.readFileSync(full + '.ts', 'utf8'), {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  }).outputText
  new Function('module', 'exports', 'require', src)(m, m.exports, (key) => {
    if (key.endsWith('supabase/server'))
      return { createClient: async () => db, createAdminClient: () => admin }
    if (key === 'next/server') return { NextResponse: Response }
    if (key.startsWith('.') || key.startsWith('@/'))
      return load(
        root,
        key.startsWith('.') ? path.resolve(path.dirname(full), key) : root + key.slice(1),
        cache,
      )
    return require(key)
  })
  return (cache[full] = m.exports)
}
const dashboard = load('looga-dashboard', 'looga-dashboard/app/api/organizer/settings/route')
const review = load('back-office', 'back-office/app/api/verification/route')
function req(action, values = {}, source = origin) {
  const f = new FormData()
  for (const [k, v] of Object.entries({ action, version: String(version), ...values })) f.set(k, v)
  return dashboard.POST({
    headers: new Headers({ origin: source, 'x-org07': '1', 'content-length': '4000' }),
    nextUrl: new URL(origin),
    formData: async () => f,
  })
}
const queue = () =>
  review.POST({
    headers: new Headers({ origin: origin, 'x-org07': '1' }),
    nextUrl: new URL(origin),
    json: async () => ({ action: 'queue' }),
  })
async function main() {
  user = null
  assert.equal((await req('brand')).status, 401)
  user = uid
  role = 'staff'
  assert.equal((await req('brand')).status, 403)
  role = 'organizer'
  org.is_suspended = true
  assert.equal((await req('brand')).status, 403)
  org.is_suspended = false
  assert.equal((await req('brand', {}, 'https://invalid.example')).status, 403)
  assert.equal((await req('decide')).status, 422)
  assert.equal((await req('location', { version: 'old' })).status, 409)
  assert.equal((await req('submit', { certified: 'yes' })).status, 422)
  const values = {
    logo: new File([fs.readFileSync('tests/org07/specimen.png')], 'x.png', { type: 'image/png' }),
    cover: new File([fs.readFileSync('tests/org07/specimen.jpg')], 'x.jpg', { type: 'image/jpeg' }),
  }
  const saved = await req('brand', values)
  assert.equal(saved.status, 200)
  assert.match(saved.headers.get('Cache-Control'), /no-store/)
  assert.equal(files.size, 2)
  const prev = data.logo
  reject = true
  assert.equal((await req('brand', values)).status, 409)
  reject = false
  assert.equal(files.size, 2)
  assert.equal(data.logo, prev)
  assert.equal((await req('brand', values)).status, 200)
  assert.equal(files.size, 2)
  assert.notEqual(prev, data.logo)
  assert.equal((await req('brand', { cover: 'remove' })).status, 200)
  assert.equal(files.size, 1)
  assert.equal((await req('file', { ref: id, index: 1 })).status, 200)
  assert.equal(
    (
      await req('links', {
        value: JSON.stringify({ links: { Instagram: 'instagram.com/fictif' }, state: 'verified' }),
      })
    ).status,
    200,
  )
  assert(!data.state)
  assert.equal(data.links.Instagram, 'https://instagram.com/fictif')
  assert.equal((await req('links', { value: JSON.stringify({ links: { Instagram: '' } }) })).status, 200)
  assert.deepEqual(data.links, {})
  role = 'admin'
  assert.equal((await queue()).status, 403)
  role = 'super_admin'
  aal = 'aal1'
  assert.equal((await queue()).status, 401)
  aal = 'aal2'
  assert.equal((await queue()).status, 200)
  console.log(
    'OK actual handlers and guards: role, suspension, origin, CAS, closed proof, image rotation/removal/compensation, signed TTL, no-store, link whitelist, MFA',
  )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
