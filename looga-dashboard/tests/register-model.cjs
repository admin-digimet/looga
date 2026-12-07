const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'../lib/register')
const cache=new Map()
function load(name){
 if(cache.has(name))return cache.get(name).exports
 const m={exports:{}};cache.set(name,m)
 const source=fs.readFileSync(path.join(root,name+'.ts'),'utf8')
 new Function('module','exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports,dep=>{assert.match(dep,/^\.\/(?:types|validation|model)$/);return load(dep.slice(2))})
 return m.exports
}
const V=load('validation'),{initialRegisterState,transitionRegister}=load('model'),{REGISTER_POLICY}=load('types')
const today='2026-12-05'
const profile={lastName:'Kouamé',firstNames:'Koffi Jean',birthDate:'2000-06-15',email:'test@EXAMPLE.invalid',phoneDial:'+225',phoneNational:'07 00 00 00 00'}
const org={kind:'organization',publicName:'AfroEvent Productions',useOwnName:false,countryCode:'CI',city:'Abidjan'}
const secret='preview-only-password'
const security={password:secret,confirmation:secret,termsAccepted:true}
const challenge={email:'test@example.invalid',challengeId:'fictional-1'}
const result={kind:'simulation-verified',...challenge}
const step=(s,a)=>transitionRegister(s,a,today)
const ok=(s,a)=>{const r=step(s,a);assert.deepEqual(r.errors,{});return r.state}
const draft=()=>ok(initialRegisterState(),{type:'edit-profile',patch:profile})
const verified=()=>ok(ok(draft(),{type:'email-challenge',challenge}),{type:'email-result',result})
const organization=()=>ok(verified(),{type:'continue'})
const ready=()=>ok(ok(organization(),{type:'edit-organization',patch:org}),{type:'continue'})

test('default empty draft, independent objects, CI defaults; no deferred fields',()=>{
 const a=initialRegisterState(),b=initialRegisterState()
 assert.equal(a.stage,'profile');assert.equal(a.profile.phoneDial,'+225');assert.equal(a.organization.countryCode,'CI')
 assert.equal(a.organization.kind,null);assert.equal(a.security.termsAccepted,false);assert.equal(a.verification.status,'unverified')
 assert.notEqual(a.profile,b.profile);assert.notEqual(a.security,b.security)
 assert.deepEqual(Object.keys(a.profile).sort(),Object.keys(profile).sort())
 assert.deepEqual(Object.keys(a.organization).sort(),Object.keys(org).sort())
 assert.deepEqual(Object.keys(a.security).sort(),Object.keys(security).sort())
})
test('validated policy constants',()=>{
 assert.deepEqual(REGISTER_POLICY,{minimumAge:18,minimumPasswordLength:12,recommendedPasswordLength:16,emailCodeDigits:6,emailCodeLifetimeSeconds:600,emailResendDelaySeconds:60,emailMaxAttemptsPerCode:5})
 assert.ok(Object.isFrozen(REGISTER_POLICY))
})
test('strict date parsing and exact eighteenth birthday',()=>{
 assert.equal(V.ageOn('2008-12-05',today),18);assert.equal(V.ageOn('2008-12-06',today),17)
 for(const d of ['2027-01-01','2000-02-30','2001-02-29','1900-02-29','2000-13-01','0000-01-01','2000-6-15',''])assert.equal(V.ageOn(d,today),null,d)
 assert.equal(V.ageOn('2000-02-29','2018-02-28'),17);assert.equal(V.ageOn('2000-02-29','2018-03-01'),18)
 assert.equal(V.ageOn('2000-01-01','bad'),null)
})
test('profile requires all five fields and age, without collecting personal location',()=>{
 const blank=V.validateProfile(initialRegisterState().profile,today)
 for(const k of ['lastName','firstNames','birthDate','email','phoneNational'])assert.equal(blank[k],'required')
 assert.deepEqual(V.validateProfile(profile,today),{})
 assert.equal(V.validateProfile({...profile,birthDate:'2008-12-06'},today).birthDate,'underage')
 assert.equal(V.validateProfile({...profile,birthDate:'2008-02-31'},today).birthDate,'invalid')
})
test('email syntax and domain-only normalization',()=>{
 assert.equal(V.normalizedEmail(' Test@EXAMPLE.COM '),'Test@example.com')
 for(const e of ['','test@','@example.com','a b@example.com','a@@example.com','a@.com','a@-abc.com','a@abc..com','a..b@example.com'])assert.equal(V.validEmail(e),false,e)
 assert.equal(V.validEmail(profile.email),true)
})
test('phone format checks: CI ten digits and international E164 length',()=>{
 assert.equal(V.normalizedPhone('+225','07 00 00 00 00'),'+2250700000000')
 assert.equal(V.normalizedPhone('+221','77 123 45 67'),'+221771234567')
 for(const [dial,n] of [['225','0700000000'],['+225','070000000'],['+225','07000000000'],['+33','abcdefg'],['+33','123456789012345'],['+0','1234567']])assert.equal(V.normalizedPhone(dial,n),null)
})
test('organization kind, public name, country and city mandatory',()=>{
 assert.deepEqual(V.validateOrganization(profile,org),{})
 const errors=V.validateOrganization(profile,initialRegisterState().organization)
 assert.equal(errors.kind,'required');assert.equal(errors.publicName,'required');assert.equal(errors.city,'required')
 assert.equal(V.validateOrganization(profile,{...org,countryCode:'Côte d’Ivoire'}).countryCode,'invalid')
 assert.equal(V.validateOrganization(profile,{...org,useOwnName:true}).useOwnName,'invalid')
})
test('independent may use own public name; organization may not',()=>{
 const independent={...org,kind:'independent',useOwnName:true,publicName:''}
 assert.equal(V.effectivePublicName(profile,independent),'Koffi Jean Kouamé')
 assert.deepEqual(V.validateOrganization(profile,independent),{})
 assert.equal(V.effectivePublicName(profile,{...independent,kind:'organization'}),'')
 assert.equal(V.publicInitials('AfroEvent Productions'),'AP');assert.equal(V.publicInitials('Événements'),'É');assert.equal(V.publicInitials(''),'LO')
})
test('password length, equality, consent; no artificial complexity requirement',()=>{
 assert.equal(V.passwordLengthStatus('a'.repeat(11)),'short')
 assert.equal(V.passwordLengthStatus('a'.repeat(12)),'minimum')
 assert.equal(V.passwordLengthStatus('a'.repeat(16)),'recommended')
 assert.equal(V.passwordLengthStatus('😀'.repeat(6)),'short')
 assert.deepEqual(V.validateSecurity(security),{})
 assert.equal(V.validateSecurity({...security,confirmation:'no'}).confirmation,'mismatch')
 assert.equal(V.validateSecurity({...security,termsAccepted:false}).termsAccepted,'notAccepted')
 assert.equal(V.validateSecurity({...security,password:'12345678901'}).password,'tooShort')
})
test('cannot advance with incomplete profile, or without email verification',()=>{
 assert.equal(step(initialRegisterState(),{type:'continue'}).state.stage,'profile')
 const r=step(draft(),{type:'continue'});assert.equal(r.state.stage,'profile');assert.equal(r.errors.emailVerification,'notVerified')
 assert.equal(step(initialRegisterState(),{type:'email-challenge',challenge}).state.verification.status,'unverified')
})
test('challenge and proof bound to normalized email and current id',()=>{
 const s=draft(),p=ok(s,{type:'email-challenge',challenge})
 assert.equal(p.verification.status,'pending')
 assert.equal(step(s,{type:'email-result',result}).errors.emailVerification,'staleChallenge')
 assert.equal(step(p,{type:'email-result',result:{...result,challengeId:'old'}}).errors.emailVerification,'staleChallenge')
 assert.equal(step(p,{type:'email-result',result:{...result,email:'other@example.invalid'}}).errors.emailVerification,'staleChallenge')
 assert.equal(step(p,{type:'email-result',result:{kind:'simulation-rejected',reason:'expired'}}).state.verification.status,'pending')
 assert.equal(ok(p,{type:'email-result',result}).verification.status,'verified')
})
test('changing email invalidates pending/verified proof; stale result cannot restore it',()=>{
 for(const s of [ok(draft(),{type:'email-challenge',challenge}),verified()]){
  const next=ok(s,{type:'edit-profile',patch:{email:'other@example.invalid'}})
  assert.equal(next.verification.status,'unverified')
  assert.equal(step(next,{type:'email-result',result}).errors.emailVerification,'staleChallenge')
 }
 assert.equal(ok(verified(),{type:'edit-profile',patch:{email:' test@EXAMPLE.INVALID '}}).verification.status,'verified')
})
test('resending replaces pending challenge and old result is rejected',()=>{
 const p=ok(draft(),{type:'email-challenge',challenge})
 const newer=ok(p,{type:'email-challenge',challenge:{...challenge,challengeId:'fictional-2'}})
 assert.equal(step(newer,{type:'email-result',result}).errors.emailVerification,'staleChallenge')
})
test('organization cannot advance incomplete; country change clears old city',()=>{
 const s=organization()
 assert.equal(step(s,{type:'continue'}).state.stage,'organization')
 const filled=ok(s,{type:'edit-organization',patch:org})
 const changed=ok(filled,{type:'edit-organization',patch:{countryCode:'SN'}})
 assert.equal(changed.organization.city,'');assert.equal(step(changed,{type:'continue'}).errors.city,'required')
 const own=ok(filled,{type:'edit-organization',patch:{kind:'independent',useOwnName:true}})
 assert.equal(ok(own,{type:'edit-organization',patch:{kind:'organization'}}).organization.useOwnName,false)
})
test('navigation preserves draft and disallows wrong-stage edits or completion',()=>{
 const s=ready(),secured=ok(s,{type:'edit-security',patch:security})
 const back=ok(secured,{type:'back'}),back2=ok(back,{type:'back'})
 assert.deepEqual(back2.profile,s.profile);assert.deepEqual(back2.organization,s.organization);assert.deepEqual(back2.security,security)
 assert.equal(step(back2,{type:'complete-simulation'}).errors.stage,'wrongStage')
 assert.equal(step(secured,{type:'edit-profile',patch:{email:'x@example.com'}}).errors.stage,'wrongStage')
 assert.equal(step(secured,{type:'continue'}).errors.stage,'wrongStage')
})
test('final simulation revalidates every step, drops sensitive data and cannot replay',()=>{
 const s=ready()
 assert.equal(step(s,{type:'complete-simulation'}).errors.termsAccepted,'notAccepted')
 const secured=ok(s,{type:'edit-security',patch:security})
 assert.equal(step({...secured,verification:{status:'unverified'}},{type:'complete-simulation'}).errors.emailVerification,'notVerified')
 assert.equal(step({...secured,profile:{...secured.profile,birthDate:'2010-01-01'}},{type:'complete-simulation'}).errors.birthDate,'underage')
 assert.equal(step({...secured,organization:{...secured.organization,city:''}},{type:'complete-simulation'}).errors.city,'required')
 const complete=ok(secured,{type:'complete-simulation'})
 assert.deepEqual(complete,{kind:'simulation-complete',firstName:'Koffi',publicName:'AfroEvent Productions',initials:'AP'})
 assert.ok(!JSON.stringify(complete).includes(secret));assert.equal(step(complete,{type:'complete-simulation'}).errors.stage,'wrongStage')
 assert.deepEqual(ok(complete,{type:'reset'}),initialRegisterState())
})
test('model is pure: no network, persistence or platform imports',()=>{
 for(const name of ['types','validation','model']){
  const code=fs.readFileSync(path.join(root,name+'.ts'),'utf8')
  assert.doesNotMatch(code,/\bfetch\s*\(|\b(?:localStorage|sessionStorage|indexedDB|XMLHttpRequest|axios|supabase|geniuspay|process\.env|document\.cookie)\b/i)
  const ast=ts.createSourceFile(name+'.ts',code,ts.ScriptTarget.Latest,true)
  for(const node of ast.statements)if(ts.isImportDeclaration(node))assert.ok(['./types','./validation'].includes(node.moduleSpecifier.text))
 }
})

test('independent completion projects the actual own name, accents and no other fields',()=>{
 const o=ok(organization(),{type:'edit-organization',patch:{kind:'independent',useOwnName:true,countryCode:'CI',city:'Abidjan'}})
 const secured=ok(ok(o,{type:'continue'}),{type:'edit-security',patch:security})
 const snapshot=JSON.stringify(secured)
 const complete=ok(secured,{type:'complete-simulation'})
 assert.deepEqual(complete,{kind:'simulation-complete',firstName:'Koffi',publicName:'Koffi Jean Kouamé',initials:'KJ'})
 assert.equal(JSON.stringify(secured),snapshot)
 assert.deepEqual(ok(complete,{type:'reset'}),initialRegisterState())
})
test('completed registration cannot accept edits, replay proof or navigate backward',()=>{
 const complete=ok(ok(ready(),{type:'edit-security',patch:security}),{type:'complete-simulation'})
 for(const action of [{type:'back'},{type:'continue'},{type:'edit-profile',patch:profile},{type:'edit-organization',patch:org},{type:'edit-security',patch:security},{type:'email-challenge',challenge},{type:'email-result',result},{type:'complete-simulation'}]){
  const rejected=step(complete,action)
  assert.equal(rejected.state,complete)
  assert.equal(rejected.errors.stage,'wrongStage')
 }
})
test('new simulation is independent and cannot inherit an old proof, consent or public identity',()=>{
 const complete=ok(ok(ready(),{type:'edit-security',patch:security}),{type:'complete-simulation'})
 const reset=ok(complete,{type:'reset'})
 assert.deepEqual(reset,initialRegisterState())
 const second=ok(reset,{type:'edit-profile',patch:{...profile,email:'second@example.invalid'}})
 assert.equal(step(second,{type:'email-result',result}).errors.emailVerification,'staleChallenge')
 assert.equal(step(second,{type:'continue'}).errors.emailVerification,'notVerified')
 assert.equal(second.security.password,'')
 assert.equal(second.security.termsAccepted,false)
 assert.equal(second.organization.publicName,'')
})
