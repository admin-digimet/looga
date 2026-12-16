// Disposable, loopback-only GoTrue instance started by auth.sh with an ephemeral signing key.
const assert = require('node:assert/strict'),
  fs = require('node:fs'),
  crypto = require('node:crypto')
module.exports = async function testRemoval({ q, auth }) {
  assert(fs.existsSync('lab-only') && process.cwd() === process.env.LOCAL_AUTH_LAB)
  const { closeSynthetic } = require(
    process.env.SOURCE_ROOT + '/looga-dashboard/lib/dashboard/closure.ts',
  )
  const credentials = { email: crypto.randomUUID() + '@example.invalid', password: crypto.randomUUID() }
  const session = (await auth('signup', credentials)).data
  const actor = session.user.id
  const recent = async () =>
    (await auth('token?grant_type=password', credentials)).data.user?.id === actor
  await q(
    'reset role;create table tasks(actor uuid primary key,stage text);create table lab_photo(actor uuid primary key);create table lab_assignment(actor uuid primary key);',
  )
  await q("insert into public.profiles values($1,'Fictif',true,'staff')", [actor])
  await q('insert into lab_photo values($1)', [actor])
  await q('insert into lab_assignment values($1)', [actor])
  // Standard GoTrue admin credential for this isolated lab only. No credential is persisted.
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const header =
    encode({ alg: 'HS256', typ: 'JWT' }) +
    '.' +
    encode({
      role: 'service_role',
      aud: 'authenticated',
      sub: crypto.randomUUID(),
      exp: Math.floor(Date.now() / 1000) + 90,
    })
  const admin =
    header +
    '.' +
    crypto.createHmac('sha256', process.env.RF_EPHEMERAL_KEY).update(header).digest('base64url')
  let fail = true,
    blocked = false,
    balance = null,
    running = false,
    deletes = 0
  const one = async (sql) => (await q(sql, [actor])).rows[0]
  const store = {
    async exclusive(id, fn) {
      assert.equal(id, actor)
      if (running) throw Error('busy')
      running = true
      try {
        return await fn()
      } finally {
        running = false
      }
    },
    async state() {
      return (await one('select stage from tasks where actor=$1'))?.stage || null
    },
    async checkpoint(_, stage) {
      await q('insert into tasks values($1,$2) on conflict(actor) do update set stage=excluded.stage', [
        actor,
        stage,
      ])
    },
    async inspect() {
      return { balance, reasons: blocked ? ['obligation'] : [] }
    },
    async revoke() {
      assert([200, 204].includes((await auth('logout?scope=global', null, session.access_token)).status))
    },
    async removePhoto() {
      if (fail) {
        fail = false
        throw Error('storage')
      }
      await one('delete from lab_photo where actor=$1')
    },
    async retainHistory() {
      await one('delete from lab_assignment where actor=$1')
      await one('delete from public.profiles where id=$1')
    },
    async deleteAuth() {
      const result = await auth('admin/users/' + actor, null, admin, 'DELETE')
      assert([200, 204, 404].includes(result.status), 'admin deletion ' + result.status)
      assert.equal(await one('select id from auth.users where id=$1'), undefined)
      deletes++
    },
  }
  const start = (text = 'SUPPRIMER') => closeSynthetic(store, actor, text, recent)
  await assert.rejects(start(), /closed/)
  process.env.ACC01_DISPOSABLE = 'local-only'
  await assert.rejects(start('incorrect'), /closed/)
  await assert.rejects(start(), /blocked/)
  balance = 0
  blocked = true
  await assert.rejects(start(), /blocked/)
  blocked = false
  await assert.rejects(start(), /storage/)
  assert.equal(await store.state(), 'revoked')
  blocked = true
  await assert.rejects(start(), /blocked/)
  blocked = false
  const result = await Promise.allSettled([start(), start()])
  if (result[0].status === 'rejected') throw result[0].reason
  assert.equal(result[1].status, 'rejected')
  await start()
  assert.equal(deletes, 1)
  assert.equal(await store.state(), 'done')
  for (const table of ['lab_photo', 'lab_assignment'])
    assert.equal(await one('select actor from ' + table + ' where actor=$1'), undefined)
  assert.equal((await q('select count(*)::int as n from public.tickets')).rows[0].n, 1)
  assert.equal((await q('select count(*)::int as n from public.organizers')).rows[0].n, 1)
  assert.equal((await q('select count(*)::int as n from public.payout_requests')).rows[0].n, 1)
  assert((await auth('token?grant_type=password', credentials)).status >= 400)
  console.log(
    'OK synthetic GoTrue admin deletion, closed default, phrase, unknown balance, late blocker, retry, concurrent request, idempotence, preserved history. Photo and assignment adapters simulated.',
  )
}
