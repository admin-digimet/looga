const { Client } = require('pg'),
  fs = require('fs')
const c = new Client({ host: process.cwd(), user: 'lab_root', database: 'postgres' })
const read = (f) => fs.readFileSync(process.env.ROOT + '/' + f, 'utf8')
async function run() {
  await c.connect()
  await c.query('create role postgres login superuser;alter database postgres owner to postgres;')
  await c.query('set role postgres')
  const path = 'packages/event-time/edge-preview/'
  {
    await c.query('begin')
    await c.query(read(path + 'release/rehearsal-baseline.sql'))
    await c.query(read('security/org04/tests/auth.sql'))
    await c.query(
      'alter table auth.users add column email_confirmed_at timestamptz,add column banned_until timestamptz,add column deleted_at timestamptz;',
    )
    await c.query(read('looga-dashboard/docs/location/02-atomic-location-write.sql'))
    await c.query(
      "create schema cron;create table cron.job as select true active,'postgres' username,'*/10 * * * *' schedule,'select public.expire_stale_pending_tickets(30);' command;create schema supabase_migrations;create table supabase_migrations.schema_migrations as select unnest(" +
        read('security/principal/01-preflight.sql').match(/array\['20261213[^\]]+\]/)[0] +
        ') as version;alter default privileges revoke execute on functions from public;',
    )
    await c.query('commit')
    await c.query(read(path + 'temporal-release/migration-temporal.sql'))
    await c.query(read(path + 'temporal-release/cv10-phase1-reservation.sql'))
    await c.query(
      'reset role;alter role postgres nosuperuser createrole bypassrls;grant authenticator to postgres with admin true, inherit false,set false;set role postgres',
    )
  }
  await c.query('begin')
  await c.query(fs.readFileSync('acl.sql', 'utf8'))
  console.log(
    (
      await c.query(
        "select public.expire_stale_pending_tickets(30) expired, (select count(*) from pg_proc where pronamespace='public'::regnamespace) funcs",
      )
    ).rows,
  )
  await c.query("set local looga.int_lab='isolated'")
  await c.query(read('security/principal/lab-only.sql'))
  console.log('expiry 1 eligible, 2 protected, replay 0, free 1')
  await c.query('rollback')
}
run()
  .catch((e) => {
    console.error(e.message, e.code, e.where?.slice(0, 240), e.position)
    process.exitCode = 1
  })
  .finally(() => c.end())
