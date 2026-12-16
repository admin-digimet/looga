const test=require('node:test'), assert=require('node:assert/strict')
const ts=require('typescript'),fs=require('fs'),path=require('path')
const compiled=new Map()
const mobile={amount:10,method:'wave',phone_number:'0'.repeat(8)}
const bank={amount:1,method:'bank_transfer',bank_details:{bank:'FICTIF',holder:'TEST',account:'X'.repeat(9)}}
function fixture(opts={}) {
 const uid=opts.uid||'A', org={id:'org'+uid,user_id:uid,is_approved:true,is_suspended:false,...opts.org}
 const rows={
 profiles:opts.missing?[]:[{id:uid,role:'organizer',is_active:true,...opts.profile}],
 organizers:opts.none?[]:opts.multi?[org,org]:[org],
 events:[{id:'e'+uid,organizer_id:org.id},{id:'other',organizer_id:'foreign'}],
 tickets:[{event_id:'e'+uid,total_price:opts.price===undefined?100:opts.price,status:'valid'},{event_id:'other',total_price:999,status:'used'}],
 payout_requests:['paid','pending','approved','rejected'].map((status,i)=>({id:uid+i,organizer_id:org.id,...mobile,status,created_at:'2026-01-01T00:00:00Z',reviewed_at:null,paid_at:null,bank_details:null,admin_note:'PRIVATE'}))}
 let admins=0,auths=0
 for(const t of rows.tickets)Object.assign(t,{user_id:'buyer',events:rows.events.find(e=>e.id===t.event_id),quantity:1,payment_ref:'provider',reservation_id:'reservation',payments:{user_id:'buyer',id:'payment',amount:102,status:'success',confirmed_at:'2026-01-01',transaction_ref:'reservation',genius_reference:'provider'}})
 const db={auth:{getClaims:()=>({data:{claims:{sub:uid,session_id:'simulation'}}}),getUser:async()=>({data:{user:opts.out?null:{id:uid,user_metadata:{role:'organizer'}}},error:opts.revoked||(++auths>1&&opts.late)?{status:401}:null})},
 from(table){
 if(table==='tickets'&&(opts.short==='events'||opts.error==='events'))throw Error('Embedded events unavailable')
 let data=rows[table],error=opts.error===table?{message:'PRIVATE'}:null
 const q={select(){return q},order(){return q},abortSignal(){return q},
 range(from,to){data=data.slice(from,to+1);return q},neq(k,v){data=data.filter(r=>r[k]!==v);return q},
 eq(k,v){data=data.filter(r=>(k==='events.organizer_id'?r.events.organizer_id:r[k])===v);return q},in(k,v){data=data.filter(r=>v.includes(r[k]));return q},
 maybeSingle(){return {data:data[0]||null,error:error||data.length>1}},
 then(resolve){resolve({data,error,count:data.length+Number(opts.short===table)})}}
 return q}}
 const mods={'node:crypto':require('node:crypto'),'next/server':{NextResponse:Response},'@/lib/supabase/server':{createClient:async()=>db,createAdminClient:()=>{admins++;return db}}}
 function load(k,base=process.cwd()){
  if(mods[k])return mods[k]
  const f=path.resolve(base,k.replace(/^@\//,process.cwd()+'/'))+'.ts'
  if(!mods[f]){
   if(!compiled.has(f))compiled.set(f,new Function('exports','require',ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText))
   compiled.get(f)(mods[f]={},v=>load(v,path.dirname(f)))
  }
  return mods[f]
 }
 const route=load('app/api/payouts/route')
 async function check(response,status){
  const r=await response; assert.equal(r.status,status);assert.equal(r.headers.get('cache-control'),'private, no-store')
  assert.equal(r.headers.get('vary'),'Cookie')
  const raw=await r.text();assert(!raw.includes('PRIVATE')&&!raw.includes(mobile.phone_number));return JSON.parse(raw)
 }
 return {get:(s)=>check(route.GET(),s),post:(body,s)=>check(route.POST(new Request('http://localhost/',{method:'POST',headers:{'content-type':'application/json'},body:body===undefined?'{':JSON.stringify(body)})),s),admins:()=>admins}
}
for(const [name,o,s] of [
 ['absent',{out:true},401],['revoked',{revoked:true},401],['client spoof',{profile:{role:'user'}},403],['staff',{profile:{role:'staff'}},403],['inactive staff',{profile:{role:'staff',is_active:false}},403],['inactive',{profile:{is_active:false}},403],['missing',{missing:true},403],['no org',{none:true},403],['foreign',{org:{user_id:'B'}},403],['multiple',{multi:true},503],['suspended',{org:{is_suspended:true}},403],['read error',{error:'organizers'},503],['profile error',{error:'profiles'},503],['admin',{profile:{role:'admin'}},403]
])test(name,async()=>{const f=fixture(o);await f.get(s);await f.post(mobile,s);assert.equal(f.admins(),0)})
test('unapproved history only',async()=>{const f=fixture({org:{is_approved:false}});await f.post(mobile,403);assert.equal(f.admins(),0);await f.get(200)})
test('isolated DTO and balance',async()=>{for(const uid of ['A','B']){
 const r=await fixture({uid}).get(200)
 assert.deepEqual(r.summary,{gross:100,fees:null,net:null,paid:0,held:30,available:null})
 assert(r.payouts.length===4&&r.payouts.every(x=>x.id.startsWith(uid)&&!('admin_note' in x)&&!('phone_number' in x)&&x.mask==='•••• 0000'))
}})
test('revocation before response',async()=>fixture({late:true}).get(401))
for(const t of ['events','tickets','payout_requests'])for(const k of ['short','error'])test(t+k,async()=>fixture({[k]:t}).get(503))
test('zero sales and reserved amounts signal deficit',async()=>{const r=await fixture({price:0}).get(200);assert.equal(r.summary.available,null);assert.equal(r.anomaly,true)})
for(const price of [null,'10',-1,1.2,2**54])test('reject price or deficit '+price,async()=>fixture({price}).get(503))
for(const [i,b] of [undefined,null,{},...['1',null,0,-1,1.1,2**31,2**54].map(amount=>({...mobile,amount})),{...mobile,status:'paid'},{...mobile,method:'other'},{...mobile,phone_number:''},{...mobile,phone_number:'abc'},{...bank,bank_details:{}},{...bank,bank_details:{...bank.bank_details,extra:true}}].entries())test('invalid '+i,async()=>fixture().post(b,400))
test('valid methods, insufficient and duplicate attempts stay closed',async()=>{
 const f=fixture()
 await Promise.all([bank,mobile,mobile,{...mobile,amount:71},{...mobile,method:'mtn_momo'},{...mobile,method:'orange_money'}].map(b=>f.post(b,409)))
 assert.equal(f.admins(),0)
})

// Serial specification only. Never use this in production or as a distributed lock.
function model(){
 const receipts=new Map()
 const balances=new Map()
 return (org,key,amount,active=true)=>{
   if(!active)return 'denied'
   const scope=JSON.stringify([org,'financial.request_payout',key])
   const prior=receipts.get(scope)
   if(prior)return prior.amount===amount?prior.id:'conflict'
   const funds=balances.get(org)??100
   if(amount>funds)return 'insufficient'
   balances.set(org,funds-amount)
   const id=receipts.size+1
   receipts.set(scope,{id,amount})
   return id
 }
}
test('spec lost response and replay',()=>{const send=model();send('a','k',60);assert.equal(send('a','k',60),1);assert.equal(send('a','k',61),'conflict');assert.equal(send('a','k',60,false),'denied')})
test('spec distinct intents and insufficient funds after reservation',()=>{const send=model();assert.equal(send('a','k',40),1);assert.equal(send('a','l',40),2);assert.equal(send('a','m',21),'insufficient')})
test('spec scope is distinct',()=>{const send=model();assert.equal(send('a','k',5),1);assert.equal(send('b','k',5),2)})
