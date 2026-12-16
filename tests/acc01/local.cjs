const fs = require('fs'),
  { Client } = require('pg'),
  { randomUUID: id } = require('crypto'),
  assert = require('assert/strict')
assert(fs.existsSync('lab-only') && process.cwd() === process.env.LOCAL_AUTH_LAB)
const db = new Client({ user: 'postgres', database: 'postgres', host: process.cwd() + '/sock' })
async function auth(route, body, token, method = 'POST') {
  const res = await fetch('http://127.0.0.1:59888/' + route, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, data: await res.json().catch(() => null) }
}
const claims = (session) => JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url'))
async function run() {
  await db.connect()
  const q = (sql, args) => db.query(sql, args)
  const credentials = { email: id() + '@example.invalid', password: 'Aa1!' + id() }
  const login = async () => (await auth('token?grant_type=password', credentials)).data
  const first = (await auth('signup', credentials)).data
  assert(first?.access_token)
  const actor = first.user.id,
    sid = claims(first).session_id
  const other = await login()
  await q(`create role anon;create role authenticated;create role service_role;
 create schema storage;create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table public.profiles(id uuid,name text,is_active boolean,role text);
 create table public.organizers(user_id uuid,is_suspended boolean,id uuid default gen_random_uuid());
 create table public.staff_accounts(id uuid,organizer_id uuid,user_id uuid,is_active boolean);
 create table public.event_staff_assignments(staff_id uuid);
 create table public.tickets(user_id uuid,event_id uuid);
 create table public.payments(user_id uuid);
 create table public.payout_requests(organizer_id uuid);
 create table public.reports(reporter_id uuid,target_id uuid);
 create table public.support_messages(user_id uuid);
 create table public.events(id uuid,organizer_id uuid,status text,end_at timestamptz);
 create schema org05;create table org05.invitations(issuer_id uuid,staff_id uuid,organizer_id uuid);
 create schema org07;create table org07.requests(applicant uuid);
 insert into public.profiles values('${actor}','Nom historique',true,'organizer');`)
  await q(fs.readFileSync(process.env.SOURCE_ROOT + '/security/acc01/personal.sql', 'utf8'))
  await q(fs.readFileSync(process.env.SOURCE_ROOT + '/security/acc01/access.sql', 'utf8'))
  const security = async (op) =>
    (await q('select public.acc01_security($1,$2,$3) v', [actor, sid, op])).rows[0].v
  const rpc = async (op, x = {}, session = sid, user = actor) =>
    (await q('select public.acc01_personal($1,$2,$3,$4) v', [user, session, op, x])).rows[0].v
  for (const role of ['anon', 'authenticated']) {
    await q('set role ' + role)
    await assert.rejects(rpc('read'), { code: '42501' })
    await assert.rejects(q('select * from acc01.personal'), { code: '42501' })
  }
  await q('set role service_role')
  const devices = await security('devices')
  assert.equal(devices.filter((s) => s.current).length, 1)
  assert.equal(devices.length, 2)
  assert(!JSON.stringify(devices).includes(sid))
  assert.deepEqual(await security('review'), [])
  await q('reset role')
  await q('insert into public.organizers(user_id,is_suspended) values($1,false)', [actor])
  await q(
    "insert into public.events select gen_random_uuid(),id,'published',now()+interval '1 day' from public.organizers; insert into public.tickets select null,id from public.events;insert into public.payout_requests select id from public.organizers",
  )
  assert.deepEqual(await security('review'), ['owner', 'balance', 'events', 'tickets', 'payouts'])
  await q("update public.profiles set role='staff'")
  await assert.rejects(rpc('read'))
  await q(
    'insert into public.staff_accounts select gen_random_uuid(),id,$1,true from public.organizers',
    [actor],
  )
  assert((await rpc('read')).name)
  await q("update public.profiles set role='organizer';set role service_role")
  console.log(
    'OK two sessions, redacted metadata, owner, unknown balance, events, tickets, payouts, staff access',
  )
  const old = await rpc('read')
  assert.equal(old.name, 'Nom historique')
  assert.equal(old.family, '')
  await assert.rejects(rpc('read', {}, id()))
  await assert.rejects(rpc('read', {}, sid, id()))
  await assert.rejects(rpc('save', { role: 'admin' }))
  const fields = { family: 'Spécimen', given: 'Test', birth: '2000-02-29' }
  await assert.rejects(rpc('save', { ...fields, birth: '2099-01-01' }))
  const p = await rpc('save', { ...fields, photo: id() })
  await assert.rejects(rpc('save', fields))
  const after = await rpc('save', { ...fields, revision: p.revision, photo: null, birth: null })
  assert.equal(after.name, 'Test Spécimen')
  assert.equal(after.birth, '')
  assert.equal(after.photo, null)
  assert.equal(await rpc('limit'), true)
  assert.equal(await rpc('limit'), false)
  console.log(
    'OK SQL private profile, historical name, isolated session, roles, future date, revision, photo, clearing birth and rate limit',
  )
  credentials.password = 'Zz9!' + id()
  assert.equal(
    (await auth('user', { password: credentials.password }, first.access_token, 'PUT')).status,
    200,
  )
  const out = await auth('logout?scope=others', null, first.access_token)
  assert([200, 204].includes(out.status))
  await assert.rejects(rpc('read', {}, claims(other).session_id))
  assert.equal((await rpc('read')).name, after.name)
  const refreshed = await auth('token?grant_type=refresh_token', { refresh_token: other.refresh_token })
  assert(refreshed.status >= 400)
  assert((await login()).access_token)
  await require('./removal.cjs')({ q, auth })
  console.log(
    'OK GoTrue password change, revoked parallel session, refused refresh, preserved current session, new login. Local JWT TTL',
    claims(first).exp - claims(first).iat,
    's',
  )
}
run()
  .catch((e) => {
    console.error(
      e.code || e.name,
      e.stack
        .split('\n')
        .filter((l) => l.includes('local.cjs'))
        .join(' '),
    )
    process.exitCode = 1
  })
  .finally(() => db.end())
