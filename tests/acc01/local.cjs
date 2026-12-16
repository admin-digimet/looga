const fs=require('fs'),{Client}=require('pg'),{randomUUID:id}=require('crypto'),assert=require('assert/strict')
assert(fs.existsSync('lab-only')&&process.cwd()===process.env.LOCAL_AUTH_LAB)
const db=new Client({user:'postgres',database:'postgres',host:process.cwd()+'/sock'})
async function auth(route,body,token,method='POST'){
 const res=await fetch('http://127.0.0.1:59888/'+route,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body?JSON.stringify(body):undefined})
 return {status:res.status,data:await res.json().catch(()=>null)}
}
const claims=session=>JSON.parse(Buffer.from(session.access_token.split('.')[1],'base64url'))
async function run(){
 await db.connect()
 const q=(sql,args)=>db.query(sql,args)
 const credentials={email:id()+'@example.invalid',password:'Aa1!'+id()}
 const login=async()=> (await auth('token?grant_type=password',credentials)).data
 const first=(await auth('signup',credentials)).data
 assert(first?.access_token)
 const actor=first.user.id,sid=claims(first).session_id
 const other=await login()
 await q(`create role anon;create role authenticated;create role service_role;
 create schema storage;create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table public.profiles(id uuid,name text,is_active boolean,role text);
 create table public.organizers(user_id uuid,is_suspended boolean);
 insert into public.profiles values('${actor}','Nom historique',true,'organizer');`)
 await q(fs.readFileSync(process.env.SOURCE_ROOT+'/security/acc01/personal.sql','utf8'))
 const rpc=async(op,x={},session=sid,user=actor)=>(await q('select public.acc01_personal($1,$2,$3,$4) v',[user,session,op,x])).rows[0].v
 for(const role of ['anon','authenticated']){
 await q('set role '+role);await assert.rejects(rpc('read'),{code:'42501'});await assert.rejects(q('select * from acc01.personal'),{code:'42501'})}
 await q('set role service_role')
 const old=await rpc('read');assert.equal(old.name,'Nom historique');assert.equal(old.family,'')
 await assert.rejects(rpc('read',{},id()))
 await assert.rejects(rpc('read',{},sid,id()))
 await assert.rejects(rpc('save',{role:'admin'}))
 const fields={family:'Spécimen',given:'Test',birth:'2000-02-29'}
 await assert.rejects(rpc('save',{...fields,birth:'2099-01-01'}))
 const p=await rpc('save',{...fields,photo:id()})
 await assert.rejects(rpc('save',fields))
 const after=await rpc('save',{...fields,revision:p.revision,photo:null,birth:null})
 assert.equal(after.name,'Test Spécimen');assert.equal(after.birth,'');assert.equal(after.photo,null)
 assert.equal(await rpc('limit'),true);assert.equal(await rpc('limit'),false)
 console.log('OK SQL private profile, historical name, isolated session, roles, future date, revision, photo, clearing birth and rate limit')
 credentials.password='Zz9!'+id()
 assert.equal((await auth('user',{password:credentials.password},first.access_token,'PUT')).status,200)
 const out=await auth('logout?scope=others',null,first.access_token)
 assert([200,204].includes(out.status))
 await assert.rejects(rpc('read',{},claims(other).session_id))
 assert.equal((await rpc('read')).name,after.name)
 const refreshed=await auth('token?grant_type=refresh_token',{refresh_token:other.refresh_token})
 assert(refreshed.status>=400)
 assert((await login()).access_token)
 console.log('OK GoTrue password change, revoked parallel session, refused refresh, preserved current session, new login. Local JWT TTL',claims(first).exp-claims(first).iat,'s')
}
run().catch(e=>{console.error(e.code||e.name,e.stack.split('\n').filter(l=>l.includes('local.cjs')).join(' '));process.exitCode=1}).finally(()=>db.end())
