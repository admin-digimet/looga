const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const root=path.resolve(__dirname,'../..'), read=p=>fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n')
test('the ordered SQL manifest matches the canonical migration hashes',()=>{
  const generated=JSON.parse(execFileSync(process.execPath,['security/org10/prepare-sync.cjs'],{cwd:root,encoding:'utf8'}))
  assert.deepEqual(generated,JSON.parse(read('docs/organizer/org10/MIGRATIONS.json')))
  assert.equal(generated.migrations.length,13)
  assert.equal(generated.migrations.filter(m=>m.file.includes('_org10_bis_')).length,5)
})
test('public holds cannot enable prepared rights or confirm payments',()=>{
  const sql=read('security/org10/20261222223517_org10_bis_inventory.sql')
  assert.match(sql,/return org10\.hold_core\(org04\.actor\(\),p_event,p_items,p_occurrence,p_intent,false\)/)
  assert.match(sql,/holds_enabled boolean not null default false/)
  assert.match(sql,/if \(h\.quote->>'total'\)::bigint<>0 or h\.state not in \('active','consumed'\)/)
  const finish=sql.match(/create function public\.org10_finish_hold[\s\S]*?\$\$;/)?.[0]
  assert.ok(finish);assert.doesNotMatch(finish,/free_once|org10_free_order|insert into public\.(payments|tickets|wallet)/i)
})
test('rollback is gated and retains ticket and reservation history',()=>{
  const sql=read('security/org10/rollback-bis.sql')
  assert.match(sql,/suspend-bis-holds/)
  assert.match(sql,/pg_advisory_xact_lock\(406017\)/)
  assert.doesNotMatch(sql,/\b(delete|truncate|drop)\b/i)
})
