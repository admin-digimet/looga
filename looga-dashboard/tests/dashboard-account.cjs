const test=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../lib/dashboard/account.ts'),'utf8')
const mod={exports:{}};new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports)
const {accountContact,accountInitials,accountProviders}=mod.exports
test('initials and missing name',()=>{assert.equal(accountInitials('  K Diallo '),'KD');assert.equal(accountInitials(''),'•')})
test('verification requires matching authenticated contact',()=>{assert.deepEqual(accountContact('A@EXAMPLE.INVALID','a@example.invalid','2026-01-01','email'),{value:'A@EXAMPLE.INVALID',status:'Vérifié'});assert.equal(accountContact('other@example.invalid','a@example.invalid','2026-01-01','email').status,'Non vérifié');assert.equal(accountContact(null,'+2250700000000',null,'phone').status,'Non vérifié');assert.equal(accountContact(null,null,null,'phone').value,'');assert.equal(accountContact(null,null,null,'phone',false).status,'Vérification indisponible')})
test('known providers only, never infer password or OTP',()=>{assert.deepEqual(accountProviders(['email','google','unknown','email'],null),['E-mail','Google']);assert.deepEqual(accountProviders(null,null),[])})

test('unknown verification is distinct from pending or verified',()=>{assert.equal(accountContact('a@example.invalid',undefined,undefined,'email').status,'Vérification indisponible');assert.equal(accountContact('a@example.invalid','a@example.invalid',undefined,'email').status,'Vérification indisponible');assert.equal(accountContact('a@example.invalid','a@example.invalid','invalid','email').status,'Vérification indisponible');assert.equal(accountContact('a@example.invalid','a@example.invalid',null,'email').status,'Non vérifié');assert.equal(accountContact('+225 07 00 00 00 00','2250700000000','2026-01-01','phone').status,'Vérifié')})

test('CV20 optional projection failure recovers only the authenticated personal name',async()=>{
 const page=fs.readFileSync(path.join(__dirname,'../app/(dashboard)/account/page.tsx'),'utf8')
 const run=async(role,identityFailure=false,unavailableContact=false,active=true)=>{
  const reads=[];let workspace
  const data={'name,role,is_active':{name:'  CI Personnel  ',role,is_active:active},avatar_url:{avatar_url:null},email:{email:'ci@example.invalid'}}
  const client={auth:{getUser:async()=>({data:{user:{id:'ci-user',email:'ci@example.invalid',email_confirmed_at:'2026-01-01',app_metadata:{provider:'email'},user_metadata:{name:'Must not use'}}},error:null})},rpc:async()=>({data:null}),from(table){assert.equal(table,'profiles');let selected='';return {select(fields){selected=fields;reads.push(fields);return this},eq(key,id){assert.equal(key,'id');assert.equal(id,'ci-user');return this},single:async()=>{const fields=selected;return data[fields]&&!(identityFailure&&fields==='name,role,is_active')?{data:data[fields],error:null}:{data:null,error:{message:'Unavailable'}}}}}}
  const loaded={exports:{}},jsx=(type,props)=>{if(type==='workspace')workspace=props;return {type,props}}
  const req=id=>id==='react/jsx-runtime'?{jsx,jsxs:jsx}:id==='next/navigation'?{redirect:target=>{throw Error('redirect:'+target)}}:id.includes('supabase/server')?{createClient:async()=>client}:id.includes('personal-server')?{personalContext:async()=>({saved:{name:'CI Personnel'},contact:async()=>({data:null,error:unavailableContact})})}:id.includes('AccountLogout')?{AccountWorkspace:'workspace'}:id.endsWith('.css')?{}:mod.exports
  new Function('module','exports','require',ts.transpileModule(page,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.ReactJSX}}).outputText)(loaded,loaded.exports,req)
  await loaded.exports.default();return {workspace,reads}
 }
 const {workspace,reads}=await run('organizer');assert.deepEqual(reads,['name,avatar_url,role,is_active','name,role,is_active']);assert.equal(workspace.name,'CI Personnel');assert.equal(workspace.available,true);assert.equal(workspace.email.status,'Vérifié');assert.equal(workspace.phone.value,'');assert.equal(workspace.initial.name,'CI Personnel');assert.equal(workspace.canEditPhone,true);assert(!reads.some(s=>s.includes('phone')))
 const unavailable=await run('organizer',true);assert.equal(unavailable.workspace.name,'');assert.equal(unavailable.workspace.available,false)
 const missing=await run('organizer',false,true)
 assert.equal(missing.workspace.phone.status,'Vérification indisponible')
 assert.equal(missing.workspace.canEditPhone,false)
 await assert.rejects(run('organizer',false,false,false),/redirect:\/login/)
 await assert.rejects(run('customer'),/redirect:\/login\?error=not_organizer/)
})
