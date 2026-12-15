import {verified,handler} from '../edge/payment.mjs'
import {randomUUID,createHmac} from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
const secret=randomUUID(),time=String(Math.floor(Date.now()/1000))
const metadata=Object.fromEntries(['ticket_id','reservation_id','user_id','event_id'].map(k=>[k,randomUUID()]))
function req(change={},opts={}){
 const body=JSON.stringify({environment:'sandbox',event:'payment.success',data:{status:'completed',amount:1020,currency:'XOF',metadata,reference:'local',...change}})
 const sig=createHmac('sha256',secret).update(time+'.'+body).digest('hex')
 return new Request('https://example.invalid/payment/webhook',{method:'POST',headers:{'X-Webhook-Signature':sig,'X-Webhook-Timestamp':time,'X-Webhook-Event':'payment.success','X-Webhook-Environment':'sandbox',...opts},body})
}
test('signed raw bytes and stable digest',async()=>{const x=await verified(req(),secret);assert.equal(x.p_amount,1020);assert.equal(x.p_digest,(await verified(req(),secret)).p_digest)})
for(const [name,body] of Object.entries({money:{amount:2.5},currency:{currency:'EUR'},contradiction:{status:'failed'},metadata:{metadata:{}},environment:{environment:'live'}}))test(name,async()=>assert.equal(await verified(req(body),secret),null))
test('invalid or old',async()=>{assert.equal(await verified(req(),randomUUID()),null);assert.equal(await verified(req(),secret,Date.now()+301000),null)})
test('no RPC without signature',async()=>{let calls=0
 const r=await handler(k=>({SUPABASE_URL:'https://qkmfnrwqjmecpkgbjfjk.supabase.co',LOOGA_TEST_ORIGIN:'https://example.invalid',GENIUSPAY_SANDBOX_WEBHOOK_SECRET:secret})[k],()=>calls++)(req({},{'X-Webhook-Signature':''}))
 assert.equal(r.status,401);assert.equal(calls,0)})
test('inbox precedes settlement with distinct credentials and retry',async()=>{
 const env={SUPABASE_URL:'https://qkmfnrwqjmecpkgbjfjk.supabase.co',LOOGA_TEST_ORIGIN:'https://example.invalid',GENIUSPAY_SANDBOX_WEBHOOK_SECRET:secret,PAYMENT_INBOX_JWT:randomUUID(),PAYMENT_CALLER_JWT:randomUUID(),SUPABASE_ANON_KEY:randomUUID()}
 const seen=[]
 const fn=handler(k=>env[k],async(url,init)=>{
   if(new URL(url).pathname==='/rest/v1/rpc/accept_verified_notification'){
     assert.equal(init.headers.Authorization,'Bearer '+env.PAYMENT_INBOX_JWT)
     return Response.json('accepted')
   }
   assert.equal(new URL(url).pathname,'/rest/v1/rpc/settle_once')
   assert.equal(init.headers.Authorization,'Bearer '+env.PAYMENT_CALLER_JWT)
   const fields=JSON.parse(init.body)
   assert.equal(fields.p_ticket,metadata.ticket_id)
   assert.equal(fields.p_result,'success')
   assert.deepEqual(Object.keys(fields).sort(),['p_amount','p_buyer','p_currency','p_digest','p_event','p_reference','p_reservation','p_result','p_ticket'])
   seen.push(fields.p_digest)
   return Response.json(seen.length===1?'await_link':'duplicate')
 })
 assert.equal((await fn(req())).status,503)
 assert.equal((await fn(req())).status,200)
 assert.equal(seen.length,2);assert.equal(seen[0],seen[1])
})
test('unknown environment cannot send',async()=>{
 let sent=false
 const fn=handler(()=>undefined,()=>{sent=true})
 assert.equal((await fn(req())).status,403);assert.equal(sent,false)
})

test('incomplete or shared webhook credentials prevent payment calls',async()=>{
 for(const inbox of [undefined,'identical']){
  const env={SUPABASE_URL:'https://qkmfnrwqjmecpkgbjfjk.supabase.co',LOOGA_TEST_ORIGIN:'https://example.invalid',GENIUSPAY_SANDBOX_WEBHOOK_SECRET:secret,PAYMENT_CALLER_JWT:'identical',PAYMENT_INBOX_JWT:inbox}
  let calls=0
  const fn=handler(k=>env[k],()=>{calls++})
  assert.equal((await fn(req())).status,503)
  assert.equal(calls,0)
 }
})

for(const [label,link,override,status] of [
 ['hosted desktop','https://geniuspay.ci/checkout/MTX-test',{},200],
 ['Wave mobile','https://wave.com/pay/test',{},200],
 ['unexpected host','https://example.invalid/checkout',{},503],
 ['wrong amount','https://wave.com/pay/test',{amount:1019},503],
 ['missing reference','https://wave.com/pay/test',{reference:null},503],
 ['live merchant','https://geniuspay.ci/checkout/MTX-test',{},503],
 ['non sandbox','https://wave.com/pay/test',{environment:'live'},503]
])test('offline initiation '+label,async()=>{
 const env={SUPABASE_URL:'https://qkmfnrwqjmecpkgbjfjk.supabase.co',LOOGA_TEST_ORIGIN:'https://example.invalid',
  PAYMENT_INBOX_JWT:randomUUID(),PAYMENT_CALLER_JWT:randomUUID(),SUPABASE_ANON_KEY:randomUUID(),SUPABASE_SERVICE_ROLE_KEY:randomUUID(),
  ALLOW_SANDBOX_CHECKOUT:'yes',GENIUSPAY_SANDBOX_PUBLIC:'pk_sandbox_'+randomUUID(),GENIUSPAY_SANDBOX_PRIVATE:'sk_sandbox_'+randomUUID(),GENIUSPAY_SANDBOX_WEBHOOK_SECRET:secret}
 const calls=[]
 const fn=handler(k=>env[k],async(u,o)=>{
  const route=new URL(u).pathname;calls.push(route)
  if(route==='/auth/v1/user')return Response.json({id:metadata.user_id})
  if(route==='/api/v1/merchant/account')return Response.json({success:true,data:{status:'active',environment:label==='live merchant'?'live':'sandbox'}})
  if(route==='/rest/v1/rpc/checkout_once')return Response.json({action:'create',ticket_id:metadata.ticket_id,amount:1020})
  if(route==='/api/v1/merchant/payments'){
   const b=JSON.parse(o.body)
   assert.deepEqual(b.metadata,metadata);assert.equal(b.amount,1020);assert.equal(o.redirect,'error')
   return Response.json({success:true,data:{amount:1020,reference:'MTX-test',currency:'XOF',environment:'sandbox',status:'pending',payment_url:link,...override}})
  }
  assert.equal(route,'/rest/v1/rpc/link_once')
  assert.equal(JSON.parse(o.body).p_checkout_url,link)
  return Response.json('linked')
 })
 const response=await fn(new Request('https://example.invalid/payment/init',{method:'POST',headers:{Authorization:'Bearer '+randomUUID()},body:JSON.stringify({eventId:metadata.event_id,ticketTypeId:randomUUID(),quantity:1,reservationId:metadata.reservation_id})}))
 assert.equal(response.status,status)
 if(label==='live merchant')assert.deepEqual(calls,['/auth/v1/user','/api/v1/merchant/account'])
 assert.equal(calls.includes('/rest/v1/rpc/link_once'),status===200)
 if(status===200)assert.equal((await response.json()).checkoutUrl,link)
})
