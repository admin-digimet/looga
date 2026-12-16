const assert = require('node:assert/strict'),
  fs = require('fs'),
  es = require('esbuild')
function load(file) {
  const m = { exports: {} }
  const code = es.buildSync({
    entryPoints: [file],
    bundle: true,
    platform: 'node',
    external: ['sharp'],
    write: false,
  }).outputFiles[0].text
  new Function('module', 'exports', 'require', code)(m, m.exports, require)
  return m.exports
}
const { fields, proofs, completion, kinds, networks, link } = load('packages/event-ui/org07.ts')
const { getEventLifecycle } = load('packages/event-time/index.ts')
async function run() {
  const p = {
    name: 'Studio',
    description: 'Profil',
    kind: 'solo',
    sectors: ['festival', 'concerts'],
    links: {},
  }
  for (const kind of Object.keys(kinds)) {
    assert(fields('identity', { ...p, kind }))
    assert.equal(proofs[kind].length, ['public', 'association', 'company'].includes(kind) ? 2 : 1)
  }
  for (const bad of [
    { description: 'x'.repeat(501) },
    { kind: 'admin' },
    { sectors: ['unknown'] },
    { name: '<svg>' },
  ])
    assert.equal(fields('identity', { ...p, ...bad }), null)
  for (const city of ['Abidjan', 'Assinie', 'Grand-Bassam']) assert(fields('location', { city }))
  assert.equal(fields('location', { city: 'Test' }), null)
  const q = { name: '', description: '', kind: '', city: '' }
  for (const [i, x] of [
    {},
    { name: 'Nom' },
    { kind: 'solo' },
    { city: 'Abidjan' },
    { description: 'Profil' },
    { logo: 'https://example.invalid/logo' },
  ].entries()) {
    Object.assign(q, x)
    assert.equal(completion(q).filter((v) => v[1]).length, i)
  }
  for (const [i, s] of [
    'example.org',
    'instagram.com/id',
    'facebook.com/id',
    'tiktok.com/@id',
    'youtube.com/id',
    '+225 0102030405',
  ].entries())
    assert(link(networks[i], s))
  for (const bad of [
    'javascript:alert(1)',
    'data:text/html,hello',
    'https://user:pass@example.org',
    'https://instagram.com.example.org/id',
    'http://instagram.com/id',
    '//instagram.com',
    'file:///bad',
  ])
    assert.equal(link('Instagram', bad), null)
  assert.equal(link(networks[5], '22512'), null)
  assert.deepEqual(fields('links', { links: { Instagram: '' } }), { links: {} })
  for (const status of ['published', 'draft', 'cancelled']) {
    const e = { status, start_at: '2027-01-01T14:00:00Z', end_at: '2027-01-01T16:00:00Z' }
    assert.equal(getEventLifecycle(e, '2026-01-01T14:00:00Z') === 'upcoming', status === 'published')
    assert.notEqual(getEventLifecycle(e, '2028-01-01T14:00:00Z'), 'upcoming')
  }
  process.env.ORG07_LAB = 'synthetic'
  process.env.NODE_ENV = 'development'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost:54321'
  const { prepare } = load('looga-dashboard/lib/org07-media.ts')
  const sharp = require('sharp')
  for (const [ext, type] of [
    ['jpg', 'image/jpeg'],
    ['png', 'image/png'],
    ['pdf', 'application/pdf'],
  ]) {
    const file = new File([fs.readFileSync('tests/org07/specimen.' + ext)], 'x', { type })
    assert.equal((await prepare(file, 'proof')).ext, ext)
    await assert.rejects(prepare(new File([file, 'x'], 'x', { type }), 'proof'))
    if (ext === 'pdf') continue
    for (const slot of ['logo', 'cover']) {
      const img = await prepare(file, slot, 20)
      const m = await sharp(img.bytes).metadata()
      assert.equal(m.format, 'webp')
      assert(!m.exif)
      assert.equal(m.width, slot === 'logo' ? 160 : 400)
    }
  }
  await assert.rejects(prepare(new File(['not an image'], 'logo', { type: 'image/png' }), 'logo'))
  await assert.rejects(prepare(new File([Buffer.alloc(5242881)], 'logo', { type: 'image/png' }), 'logo'))
  process.env.NODE_ENV = 'production'
  await assert.rejects(
    load('looga-dashboard/lib/org07-media.ts').prepare(
      new File([fs.readFileSync('tests/org07/specimen.pdf')], 'proof', { type: 'application/pdf' }),
      'proof',
    ),
  )
  console.log(
    'OK six types, sectors, cities, six scores, six links, lifecycle, crop, WebP, invalid media, specimen hashes, production lock',
  )
}
run().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
