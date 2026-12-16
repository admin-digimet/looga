// Only the disposable cluster prepared in a fresh FIN01 socket directory.
const fs = require('fs'),
  assert = require('assert/strict'),
  { Client } = require('pg')
const host = process.env.FIN_SOCKET
assert(host?.startsWith('/tmp/fin01-') && fs.existsSync(host + '/db/PG_VERSION'))
const db = new Client({ host, user: 'postgres', database: 'postgres', port: 55389 })
const lines = (file, from, to) =>
  fs
    .readFileSync('security/org04/s09/' + file + '.sql', 'utf8')
    .split('\n')
    .slice(from - 1, to)
    .join('\n')
;(async () => {
  await db.connect()
  try {
    await db.query(
      'create role service_role;create table public.payout_requests(id integer primary key,amount integer);insert into public.payout_requests values(1,5000);grant select on public.payout_requests to service_role',
    )
    await db.query(lines('20261215085953', 420, 423))
    await db.query(lines('20261215093501', 4, 5))
    await db.query(lines('20261215094832', 4, 5))
    for (const role of ['postgres', 'service_role']) {
      await db.query('set role ' + role)
      for (const sql of [
        'insert into payout_requests values(2,1000)',
        'update payout_requests set amount=1',
        'delete from payout_requests',
        'truncate payout_requests',
      ]) {
        await assert.rejects(
          db.query(sql),
          (err) => err.code === '42501' && (role !== 'postgres' || err.message === 'payouts suspended'),
        )
        console.log(role, sql.split(' ')[0], 'denied 42501')
      }
      assert.deepEqual((await db.query('select * from payout_requests')).rows, [{ id: 1, amount: 5000 }])
    }
  } finally {
    await db.end()
  }
})()
