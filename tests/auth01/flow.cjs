const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),path=require('node:path')
function load(file, overrides={}){
 const code=ts.transpileModule(fs.readFileSync(file+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 const exp={}
 new Function('exports','require',code)(exp,key=>overrides[key]??(key.startsWith('.')?load(path.resolve(path.dirname(file),key),overrides):require(key)))
 return exp
}
const live=load('looga-dashboard/lib/register/live')
const password=String.fromCharCode(65,97,56,35)+'a'.repeat(4)
const valid={...live.empty,family:'Test',given:'Awa',birth:'2000-02-29',phone:'0102030405',email:'lab@example.invalid',brand:'Test Lab',city:'Assinie',kind:'solo',password,confirm:password}
for(const [name,patch] of Object.entries({missing:{given:''},birth:{birth:'2001-02-29'},future:{birth:'2090-01-01'},email:{email:'bad'},phone:{phone:'+22512'},role:{role:'admin'},city:{city:'Unknown'},kind:{kind:'constructor'},country:{country:'XX'},short:{password:password.slice(1),confirm:password.slice(1)},mismatch:{confirm:'different'}}))test(name,()=>assert.ok(!live.parse({...valid,...patch},null)))
test('8 and private fields',()=>{
 const v=live.parse(valid,null)
 assert.equal(v.profile.phone,'+2250102030405')
 assert.ok(!('password' in v.profile))
})
test('legal versions',()=>{
 const docs={terms:'test-a',privacy:'test-b'}
 assert.ok(!live.parse(valid,docs))
 assert.ok(live.parse({...valid,consent:JSON.stringify(['test-a','test-b'])},docs))
})
for(const mode of ['ok','duplicate','expired','busy','email-required','missing-rpc','cross-origin']){
 test('signup '+mode,async()=>{
 process.env.NEXT_PUBLIC_SUPABASE_URL='https://qkmfnrwqjmecpkgbjfjk.supabase.co'
 const user={id:'lab',app_metadata:{auth01_email_unverified:true}}
 let logged=false,cancel=0,signups=0
 const db={auth:{getUser:async()=>({data:{user:logged&&mode!=='expired'?user:null}}),signOut:async()=>{},signInWithPassword:async()=>{logged=true;return {data:{session:{},user}}}},rpc:async()=>({data:'+2250102030405'})}
 const admin={auth:{admin:{createUser:async args=>{
 signups++;assert.deepEqual(Object.keys(args.user_metadata),['auth01_intent'])
 assert.equal(args.app_metadata.auth01_email_unverified,true)
 assert.ok(args.email_confirm)
 return mode==='duplicate'?{error:{status:409}}:{data:{user}}
 }}}, rpc:async(fn,args)=>{
 if(fn==='auth01_cancel'){cancel++;return}
 assert.ok(!('password' in args.x))
 return mode==='missing-rpc'?{error:{}}:{data:mode==='busy'?null:'intent'}
 }}
 const route=load('looga-dashboard/app/auth/register/route',{'@/lib/register/live':live,'@/lib/supabase/server':{createClient:async()=>db,createAdminClient:()=>admin}})
 global.fetch=async()=>Response.json({mailer_autoconfirm:mode!=='email-required',disable_signup:false,external:{email:true}})
 const req=new Request('https://example.invalid',{method:'POST',headers:{origin:mode==='cross-origin'?'https://other.invalid':'https://example.invalid','content-type':'application/json'},body:JSON.stringify(valid)})
 req.nextUrl=new URL(req.url)
 const res=await route.POST(req)
 assert.equal(res.status,({'email-required':201,ok:201,duplicate:409,busy:409,'cross-origin':403})[mode]??503)
 assert.equal(cancel,signups)
 if(['missing-rpc','cross-origin','busy'].includes(mode))assert.equal(signups,0)
 })
}
for(const mode of ['historic','invalid','staff','suspended','missing-session'])test('login '+mode,async()=>{
 const db={auth:{signOut:async()=>{},signInWithPassword:async()=>({error:mode==='invalid'?{status:400}:null,data:{user:{id:'u'},session:mode==='missing-session'?null:{access_token:'mock',refresh_token:'mock'}}})},
 from:table=>({select:()=>({eq:()=>({single:async()=>({data:table==='profiles'?{id:'u',role:mode==='staff'?'staff':'organizer',is_active:true}:{user_id:'u',is_suspended:mode==='suspended'}})})})})}
 const api=load('looga-dashboard/lib/api/auth',{'@supabase/supabase-js':{createClient:()=>db}})
 const p=api.apiLogin(valid.email,'old')
 if(mode==='historic')assert.equal((await p).user.id,'u')
 else await assert.rejects(p)
})
test('ORG07 three completed sections before logo and description',()=>{
 const {completion}=load('packages/event-ui/org07')
 const fields=completion({name:valid.brand,kind:valid.kind,city:valid.city,logo:null,description:''})
 assert.deepEqual(fields.map(f=>f[1]),[true,false,true,true,false])
})
