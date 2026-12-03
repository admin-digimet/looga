const test=require('node:test'),assert=require('node:assert/strict'),ts=require('typescript'),fs=require('node:fs'),path=require('node:path')
const source=fs.readFileSync(path.join(__dirname,'../lib/dashboard/account.ts'),'utf8')
const mod={exports:{}};new Function('module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(mod,mod.exports)
const {accountContact,accountInitials,accountProviders}=mod.exports
test('initials and missing name',()=>{assert.equal(accountInitials('  K Diallo '),'KD');assert.equal(accountInitials(''),'•')})
test('verification requires matching authenticated contact',()=>{assert.deepEqual(accountContact('A@EXAMPLE.INVALID','a@example.invalid','2026-01-01','email'),{value:'A@EXAMPLE.INVALID',status:'Vérifié'});assert.equal(accountContact('other@example.invalid','a@example.invalid','2026-01-01','email').status,'Non vérifié');assert.equal(accountContact(null,'+2250700000000',null,'phone').status,'Non vérifié');assert.equal(accountContact(null,null,null,'phone').value,'');assert.equal(accountContact(null,null,null,'phone',false).status,'Vérification indisponible')})
test('known providers only, never infer password or OTP',()=>{assert.deepEqual(accountProviders(['email','google','unknown','email'],null),['E-mail','Google']);assert.deepEqual(accountProviders(null,null),[])})
