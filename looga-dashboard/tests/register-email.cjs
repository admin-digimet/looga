const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript')
const root=path.resolve(__dirname,'../lib/register'),cache=new Map()
function load(name){
 if(cache.has(name))return cache.get(name).exports
 const m={exports:{}};cache.set(name,m)
 new Function('module','exports','require',ts.transpileModule(fs.readFileSync(path.join(root,name+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText)(m,m.exports,dep=>{assert.match(dep,/^\.\/(?:types|validation|model|preview-email)$/);return load(dep.slice(2))})
 return m.exports
}
const {createPreviewEmailAdapter}=load('preview-email'),{initialRegisterState,transitionRegister}=load('model')
const email='Alex@example.test'
function setup(){let now=1000000;const a=createPreviewEmailAdapter(()=>now);return {a,tick:ms=>now+=ms}}
const rejected=(a,c,code,reason)=>assert.deepEqual(a.verify(c,code),{kind:'simulation-rejected',reason})
test('no challenge before request; invalid email rejected; normalized address and first six-digit demo code',()=>{
 const {a}=setup()
 assert.equal(a.snapshot(),null)
 assert.throws(()=>a.request('bad'),/invalid-preview-email/)
 const c=a.request(' Alex@EXAMPLE.test ')
 assert.equal(c.email,email);assert.ok(c.challengeId)
 assert.deepEqual(a.snapshot(),{demoCode:'482619',remaining:600,resendIn:60,attemptsLeft:5})
})
test('resend cooldown enforces exact sixty-second boundary and invalidates former code and challenge',()=>{
 const {a,tick}=setup(),c=a.request(email),first=a.snapshot().demoCode
 assert.throws(()=>a.request(email),/preview-rate-limited/)
 tick(59999);assert.equal(a.snapshot().resendIn,1);assert.throws(()=>a.request(email),/preview-rate-limited/)
 tick(1);assert.equal(a.snapshot().resendIn,0)
 const next=a.request(email),second=a.snapshot().demoCode
 assert.notEqual(next.challengeId,c.challengeId);assert.notEqual(first,second)
 rejected(a,c,first,'incorrect');assert.equal(a.snapshot().attemptsLeft,5)
 rejected(a,next,first,'incorrect');assert.equal(a.snapshot().attemptsLeft,4)
 assert.deepEqual(a.verify(next,second),{kind:'simulation-verified',...next})
})
test('exact expiry boundary at ten minutes, renewal after expiry',()=>{
 const {a,tick}=setup(),c=a.request(email),code=a.snapshot().demoCode
 tick(599999);assert.equal(a.snapshot().remaining,1)
 tick(1);assert.equal(a.snapshot().remaining,0)
 rejected(a,c,code,'expired');assert.equal(a.snapshot().attemptsLeft,5)
 const n=a.request(email)
 assert.equal(a.snapshot().remaining,600)
 assert.deepEqual(a.verify(n,a.snapshot().demoCode),{kind:'simulation-verified',...n})
})
test('valid until last millisecond',()=>{
 const {a,tick}=setup(),c=a.request(email),code=a.snapshot().demoCode
 tick(599999);assert.deepEqual(a.verify(c,code),{kind:'simulation-verified',...c})
})
test('five wrong attempts lock code; correct code cannot unlock; resend resets attempts only after cooldown',()=>{
 const {a,tick}=setup(),c=a.request(email),code=a.snapshot().demoCode
 for(let i=0;i<4;i++){rejected(a,c,'000000','incorrect');assert.equal(a.snapshot().attemptsLeft,4-i)}
 rejected(a,c,'000000','locked');assert.equal(a.snapshot().attemptsLeft,0)
 rejected(a,c,code,'locked');assert.throws(()=>a.request(email),/preview-rate-limited/)
 tick(60000);a.request(email);assert.equal(a.snapshot().attemptsLeft,5)
})
test('challenge bound to exact normalized email and consumed once',()=>{
 const {a}=setup(),c=a.request(email),code=a.snapshot().demoCode
 rejected(a,{...c,email:'Other@example.test'},code,'incorrect')
 rejected(a,{...c,challengeId:'stale'},code,'incorrect')
 assert.equal(a.snapshot().attemptsLeft,5)
 assert.deepEqual(a.verify(c,code),{kind:'simulation-verified',...c})
 assert.equal(a.snapshot(),null);rejected(a,c,code,'incorrect')
})
test('change email cancels former challenge without losing sequence; fresh adapter starts empty',()=>{
 const {a}=setup(),c=a.request(email),code=a.snapshot().demoCode
 a.cancel();assert.equal(a.snapshot(),null);rejected(a,c,code,'incorrect')
 const n=a.request('new@example.test');assert.notEqual(n.challengeId,c.challengeId)
 assert.notEqual(a.snapshot().demoCode,code);assert.equal(createPreviewEmailAdapter().snapshot(),null)
})
test('verified result is gated by pure model and enables organization only for current email',()=>{
 const {a}=setup(),today='2026-12-07'
 const initial=transitionRegister(initialRegisterState(),{type:'edit-profile',patch:{firstNames:'Alex',lastName:'Test',birthDate:'2000-01-01',email,phoneDial:'+225',phoneNational:'0102030405'}},today).state
 assert.equal(transitionRegister(initial,{type:'continue'},today).state.stage,'profile')
 const c=a.request(email),pending=transitionRegister(initial,{type:'email-challenge',challenge:c},today).state
 const result=a.verify(c,a.snapshot().demoCode)
 const changed=transitionRegister(pending,{type:'edit-profile',patch:{email:'new@example.test'}},today).state
 assert.equal(transitionRegister(changed,{type:'email-result',result},today).errors.emailVerification,'staleChallenge')
 const verified=transitionRegister(pending,{type:'email-result',result},today)
 assert.deepEqual(verified.errors,{})
 const next=transitionRegister(verified.state,{type:'continue'},today)
 assert.deepEqual(next.errors,{});assert.equal(next.state.stage,'organization');assert.deepEqual(next.state.profile,initial.profile)
})
