// Destructive phase is restricted to a fresh Unix-socket cluster and the disposable rf_trial copy.
const {createHash}=require('node:crypto'),assert=require('node:assert/strict')
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const catalog={
 roles:"select rolname,rolsuper,rolinherit,rolcreaterole,rolcreatedb,rolcanlogin,rolreplication,rolbypassrls,rolconfig from pg_roles",
 memberships:"select * from pg_auth_members",
 relations:"select nspname,relname,relkind,relowner,relacl,relrowsecurity,relforcerowsecurity from pg_class join pg_namespace n on n.oid=relnamespace where nspname in ('org04','auth','public')",
 columns:"select attrelid,attname,atttypid,attnotnull,attacl from pg_attribute where attrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace,'auth'::regnamespace))",
 policies:"select * from pg_policies",
 functions:"select pg_get_functiondef(oid),proowner,proacl,proconfig,prosecdef from pg_proc where pronamespace in ('auth'::regnamespace,'public'::regnamespace) and prokind='f'",
 triggers:"select tgname,pg_get_triggerdef(oid),tgenabled from pg_trigger where tgrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace,'auth'::regnamespace))",
 constraints:"select conrelid,conname,pg_get_constraintdef(oid),convalidated from pg_constraint where connamespace in ('auth'::regnamespace,'public'::regnamespace)",
 indexes:"select * from pg_indexes where schemaname in ('public','auth')",
 namespaces:"select nspname,nspowner,nspacl from pg_namespace where nspname in ('public','auth','org04','extensions')",
 defaults:"select * from pg_default_acl",
 sequences:"select * from pg_sequences where schemaname in ('public','auth')",
 database:"select datacl,datdba,datcollate,datctype,encoding from pg_database where datname=current_database()",
 settings:"select setrole,setconfig from pg_db_role_setting where setdatabase=(select oid from pg_database where datname=current_database())"
}
async function inventory(c){
 const result={}
 for(const [name,q] of Object.entries(catalog)){
  const rows=(await c.query(q)).rows.map(r=>JSON.stringify(r)).sort()
  result[name]={count:rows.length,sha256:digest(rows)}
 }
 for(const {name} of (await c.query("select format('%I.%I',schemaname,tablename) name from pg_tables where schemaname in ('public','auth','org04') order by 1")).rows){
  const rows=(await c.query('select to_jsonb(t)::text row from '+name+' t order by 1')).rows
  result[name]={count:rows.length,sha256:digest(rows)}
 }
 return result
}
async function clone(open,home,reset=false){
 const admin=await open('template1')
 try{
  const {rows:[where]}=await admin.query("select current_setting('data_directory') d,current_setting('listen_addresses') tcp")
  assert.equal(where.d,home+'/db');assert.equal(where.tcp,'')
  if(reset){
   // No external database name is accepted. Keep the original database untouched.
   await admin.query('drop database rf_trial')
   const roles=(await admin.query("select rolname from pg_roles where rolname like 'org04%owner' or rolname in ('looga_payment_caller','looga_denial_writer','looga_inbox_executor')")).rows
   assert.equal(roles.length,14)
   for(const {rolname} of roles){assert(/^[a-z_0-9]+$/.test(rolname));await admin.query('drop role '+rolname)}
  }
  await admin.query('create database rf_trial template postgres')
  await admin.query('alter database rf_trial set search_path=public,extensions,pg_catalog')
 }finally{await admin.end()}
}
module.exports={inventory,clone}
