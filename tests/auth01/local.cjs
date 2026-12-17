// Real, disposable GoTrue and PostgreSQL. Minimal stand-ins for existing Looga schemas.
const {Client}=require('pg'),fs=require('fs'),assert=require('assert/strict'),crypto=require('crypto')
assert.ok(fs.existsSync('lab-only')&&process.cwd()===process.env.LOCAL_AUTH_LAB)
const db=new Client({host:process.cwd()+'/sock',user:'lab_root',database:'postgres'})
async function run(){
await db.connect()
await db.query(`
create role authenticated; create role anon;create role service_role;
create schema acc01; create schema org07; create schema cron;
create function cron.schedule(text,text,text) returns int language sql as $$select 1$$;
create table public.journal(id uuid);
create table public.profiles(id uuid primary key,name text,role text,is_active boolean default true);
create function public.handle_new_user() returns trigger language plpgsql as $$begin insert into public.profiles(id,role) values(new.id,'user');return new;end$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create table public.organizers(id uuid primary key default gen_random_uuid(),user_id uuid unique,name text,is_approved boolean,is_suspended boolean);
create table acc01.personal(actor uuid primary key,family text,given_names text,birth date);
create table org07.profile(org uuid primary key,kind text check(kind='solo'),city text);
`)
for(const name of ['signup','journal','guard'])await db.query(fs.readFileSync(process.env.SOURCE_ROOT+'/security/auth01/'+name+'.sql','utf8'))
const email=crypto.randomUUID()+'@example.invalid',password='Aa1!'+crypto.randomBytes(2).toString('hex')
const call=async(path,x)=>fetch('http://127.0.0.1:59888/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(x)})
async function signup(kind){
 const intent=(await db.query('select public.auth01_prepare($1) k',[{email,family:'Test',given:'Awa',birth:'2000-01-01',phone:'+2250000000000',brand:'Lab',country:'CI',kind,city:'Assinie'}])).rows[0].k
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url')
 const header=encode({alg:'HS256',typ:'JWT'})+'.'+encode({role:'service_role',exp:Math.floor(Date.now()/1000)+60})
 const token=header+'.'+crypto.createHmac('sha256',process.env.RF_EPHEMERAL_KEY).update(header).digest('base64url')
 const result=await fetch('http://127.0.0.1:59888/admin/users',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify({email,password,email_confirm:true,user_metadata:{auth01_intent:intent},app_metadata:{auth01_email_unverified:true}})})
 await db.query('select public.auth01_cancel($1)',[intent])
 return result
}
assert.ok(!(await signup('invalid')).ok)
assert.equal((await db.query('select count(*) from auth.users')).rows[0].count,'0')
console.log('atomic rollback OK')
const res=await signup('solo')
assert.equal(res.status,200)
const account=await res.json()
assert.ok(account.id&&account.app_metadata.auth01_email_unverified)
assert.equal((await db.query("select count(*) from public.profiles p join acc01.personal a on a.actor=p.id join public.organizers o on o.user_id=p.id join org07.profile g on g.org=o.id where p.role='organizer' and g.city='Assinie' and a.given_names='Awa'")).rows[0].count,'1')
console.log('signup, eight characters, profile and organization OK')
assert.ok(!(await signup('solo')).ok)
assert.ok(!(await call('token?grant_type=password',{email,password:crypto.randomUUID()})).ok)
const login=await call('token?grant_type=password',{email,password})
assert.ok(login.ok)
const session=await login.json()
assert.ok(session.user.id===account.id&&session.refresh_token)
console.log('duplicate, invalid credentials and new login OK')
}
run().catch(e=>{console.error(e.code||e.name,e.stack.split('\n').find(x=>x.includes('local.cjs')));process.exitCode=1}).finally(()=>db.end())
