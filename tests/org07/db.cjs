// Only the disposable cluster prepared in a fresh FIN01 socket directory.
const fs = require('fs'),
  assert = require('assert/strict'),
  { Client } = require('pg')
const host = process.env.FIN_SOCKET
assert(host?.startsWith('/tmp/fin01-') && fs.existsSync(host + '/db/PG_VERSION'))
const db = new Client({ host, user: 'postgres', database: 'postgres', port: 55389 })
const { randomUUID: id } = require('crypto')
const actor = id(),
  other = id(),
  admin = id(),
  org = id(),
  file = org + '/' + id() + '.png'
const query = async (sql, args) => (await db.query(sql, args)).rows
const call = async (op, input = {}, who = actor) =>
  (await query('select public.org07_manage($1,$2,$3) as v', [who, op, { id: org, ...input }]))[0].v
const badge = async () => (await query('select public.org07_public($1) as v', [org]))[0].v
async function run() {
  await db.connect()
  await query(`create role anon; create role authenticated; create role service_role bypassrls;
 create schema storage;create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table public.profiles(id uuid,role text,is_active boolean);
 create table public.organizers(id uuid primary key,user_id uuid,name text,description text,logo_url text,website text,updated_at timestamptz default now(),is_approved boolean default true,is_suspended boolean default false);
 grant select,update on public.organizers,public.profiles to service_role;
 insert into public.profiles values('${actor}','organizer',true),('${other}','organizer',true),('${admin}','super_admin',true);
 insert into public.organizers(id,user_id,name) values('${org}','${actor}','Studio');`)
  await query(fs.readFileSync('security/org07/profile.sql', 'utf8'))
  for (const role of ['anon', 'authenticated']) {
    await query('set role ' + role)
    await assert.rejects(call('read'), { code: '42501' })
    await assert.rejects(query('select * from org07.requests'), { code: '42501' })
    assert.equal((await badge()).verified, false)
  }
  await query('set role service_role')
  await assert.rejects(call('read', {}, other))
  let p = await call('read')
  const edit = async (op, x) => (p = await call(op, { version: p.version, ...x }))
  await edit('identity', {
    name: 'Studio Test',
    kind: 'solo',
    description: 'Collectif',
    sectors: ['concerts'],
  })
  await assert.rejects(call('identity', { name: 'Invalid' }))
  const submit = { kind: 'solo', files: [file], certified: true }
  await assert.rejects(edit('submit', { ...submit, files: [id() + '/' + id() + '.png'] }))
  await edit('submit', submit)
  await assert.rejects(edit('submit', submit))
  let decision = (state, reason = '') =>
    call('decide', { ...p.requests[0], state, reason, note: 'PRIVATE' }, admin)
  await assert.rejects(decision('more'))
  await assert.rejects(decision('refused'))
  await assert.rejects(call('decide', p.requests[0]))
  await decision('more', 'Compléter')
  p = await call('read')
  assert(!JSON.stringify(p).includes('PRIVATE'))
  assert.equal(await call('file', { ref: p.requests[0].ref, index: 1 }, admin), file)
  await edit('more', { ...submit, ...p.requests[0] })
  await decision('refused', 'Incomplet')
  await edit('submit', submit)
  await decision('verified')
  await assert.rejects(decision('verified'))
  assert.equal((await badge()).verified, true)
  await edit('location', { city: 'Abidjan' })
  assert.equal((await badge()).verified, true)
  await assert.rejects(edit('identity', { ...p, name: 'Nouveau' }))
  await edit('identity', { ...p, name: 'Nouveau', confirm: true })
  assert.equal((await badge()).verified, false)
  assert.equal(p.requests[0].state, 'withdrawn')
  await edit('submit', submit)
  await decision('verified')
  await query("update public.organizers set name='Ancien canal'")
  assert.equal((await badge()).verified, false)
  await edit('submit', submit)
  await decision('verified')
  await edit('identity', { ...p, kind: 'group', confirm: true })
  assert.equal((await badge()).verified, false)
  assert.equal((await call('queue', {}, admin)).total, 4)
  assert.equal((await call('queue', { q: 'impossible', kind: 'solo' }, admin)).total, 0)
  assert.equal((await call('queue', { page: 1 }, admin)).rows.length, 0)
  await edit('submit', { ...submit, kind: 'group' })
  const peer = new Client({ host, user: 'postgres', database: 'postgres', port: 55389 })
  await peer.connect()
  try {
    await peer.query('set role service_role')
    const input = { ref: p.requests[0].ref, revision: 1, state: 'verified' }
    const results = await Promise.allSettled([
      peer.query('select public.org07_manage($1,$2,$3)', [admin, 'decide', input]),
      call('decide', input, admin),
    ])
    assert.equal(results.filter((v) => v.status === 'fulfilled').length, 1)
  } finally {
    await peer.end()
  }
  assert.equal((await badge()).verified, true)
  await edit('identity', { ...p, legal: true, confirm: true })
  assert.equal((await badge()).verified, false)
  await edit('submit', { ...submit, kind: 'group' })
  await decision('verified')
  p = await call('read')
  await decision('withdrawn', 'Réexamen')
  assert.equal((await badge()).verified, false)
  await assert.rejects(call('file', { index: 1, ref: p.requests[0].ref }, other))
  for (const role of ['staff', 'admin']) {
    await query('update public.profiles set role=$1 where id=$2', [role, other])
    await assert.rejects(call('queue', {}, other))
    await assert.rejects(call('read', {}, other))
  }
  console.log(
    'OK concurrent decisions, legal renewal, withdrawal, search, pagination, denied staff and admin',
  )
  await query('update public.organizers set is_suspended=true')
  assert.equal(await badge(), null)
  await assert.rejects(call('read'))
  console.log(
    'OK roles, scope, CAS, private paths, single case, more, rejection, resubmit, decision replay, file access, notes, badge, legacy, renewal, queue, suspension',
  )
}
run()
  .catch((e) => {
    console.error(e.message, e.position, e.where)
    process.exitCode = 1
  })
  .finally(() => db.end())
