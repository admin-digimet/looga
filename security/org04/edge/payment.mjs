// Supabase Edge runtime, Test only. Inject dependencies for offline contract tests.
const uuid = x => typeof x==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(x)
function checkoutLink(value){
 try {
  const url=new URL(value)
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&
    ['geniuspay.ci','wave.com','pay.wave.com'].includes(url.hostname)
 }catch{return false}
}
const enc=new TextEncoder()
const hash=async raw=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')
export async function verified(req,secret,now=Date.now()){
  const get=name=>req.headers.get('X-Webhook-'+name)
  const time=get('Timestamp'), signature=get('Signature')
  if(!secret||!/^\d{10}$/.test(time)||Math.abs(now/1000-Number(time))>300 ||
     !/^[0-9a-f]{64}$/i.test(signature)||get('Environment')!=='sandbox')return null
  const raw=new Uint8Array(await req.arrayBuffer())
  if(raw.length>131072)return null
  const prefix=enc.encode(time+'.'),signed=new Uint8Array(prefix.length+raw.length)
  signed.set(prefix);signed.set(raw,prefix.length)
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify'])
  if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(signature.match(/../g),x=>parseInt(x,16)),signed))return null
  const body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))
  const d=body.data,m=d?.metadata
  const states={'payment.success':'completed','payment.failed':'failed','payment.cancelled':'cancelled','payment.refunded':'refunded'}
  if(!Object.hasOwn(states,body.event)||get('Event')!==body.event||d?.status!==states[body.event]||
    (body.environment??d.environment)!=='sandbox'||[body.environment,d.environment].some(x=>x!==undefined&&x!=='sandbox')||
    ![m?.ticket_id,m?.reservation_id,m?.event_id,m?.user_id].every(uuid)||
    !Number.isSafeInteger(d.amount)||d.amount<=0||d.amount>2147483647||d.currency!=='XOF'||
    typeof d.reference!=='string'||!d.reference.trim()||d.reference.length>255)return null
  return {p_digest:await hash(raw),p_reference:d.reference,p_ticket:m.ticket_id,p_reservation:m.reservation_id,
    p_buyer:m.user_id,p_event:m.event_id,p_amount:d.amount,p_currency:d.currency,p_result:body.event.slice(8)}
}
export function handler(env,send=fetch){
 return async req=>{
  const origin=env('LOOGA_TEST_ORIGIN')
  const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store',
   'Access-Control-Allow-Origin':origin||'null','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info',
   'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Origin'}})
  const fail=(status=503)=>reply({error:'Opération non confirmée. Vérifie Mes billets avant de réessayer.'},status)
  const base=env('SUPABASE_URL')
  if(base!=='https://qkmfnrwqjmecpkgbjfjk.supabase.co'||!origin||new URL(origin).protocol!=='https:'||
     (req.headers.has('origin')&&req.headers.get('origin')!==origin))return fail(403)
  if(req.method==='OPTIONS')return reply({})
  const path=new URL(req.url).pathname.split('/payment/').at(-1)
  async function api(route,payload,auth){
    const key=env(auth?'SUPABASE_ANON_KEY':'SUPABASE_SERVICE_ROLE_KEY')
    if(!key)throw Error()
    const r=await send(base+route,{method:payload?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{apikey:key,Authorization:auth||'Bearer '+key,'Content-Type':'application/json'},body:payload?JSON.stringify(payload):undefined})
    if(!r.ok)throw Error()
    return r.json()
  }
  const rpc=(name,p)=>api('/rest/v1/rpc/'+name,p)
  try{
   if(path==='webhook'&&req.method==='POST'){
    const fields=await verified(req,env('GENIUSPAY_SANDBOX_WEBHOOK_SECRET'))
    if(!fields)return fail(401)
    const caller=env('PAYMENT_CALLER_JWT')
    const inbox=env('PAYMENT_INBOX_JWT')
    if(!caller||!inbox||inbox===caller)return fail()
    const accepted=await api('/rest/v1/rpc/accept_verified_notification',fields,'Bearer '+inbox)
    if(accepted!=='accepted')return fail()
    const result=await api('/rest/v1/rpc/settle_once',fields,'Bearer '+caller)
    if(result==='await_link')return fail(503)
    return reply({received:true},result==='review'?202:200)
   }
   const auth=req.headers.get('Authorization')
   if(!auth?.startsWith('Bearer '))return fail(401)
   const user=await api('/auth/v1/user',null,auth).catch(()=>null)
   if(!uuid(user?.id))return fail(401)
   if(req.method==='GET'&&/^(reservation|status)\/[^/]+$/.test(path)){
    const [kind,value]=path.split('/'),v=decodeURIComponent(value)
    if(kind==='reservation'?!uuid(v):!/^[a-z0-9_-]{1,255}$/i.test(v))return fail(400)
    const column=kind==='reservation'?'transaction_ref':'genius_reference'
    const rows=await api('/rest/v1/payments?select=status,genius_reference,checkout_url&user_id=eq.'+user.id+'&'+column+'=eq.'+encodeURIComponent(v)+'&limit=2')
    if(rows.length!==1)return fail(404)
    const p=rows[0]
    if(p.checkout_url&&!checkoutLink(p.checkout_url))return fail(409)
    return reply({status:p.status,reference:p.genius_reference,checkoutUrl:p.checkout_url,checkout_url:p.checkout_url})
   }
   if(req.method!=='POST'||path!=='init')return fail(404)
   const {eventId,ticketTypeId,quantity,reservationId}=await req.json()
   if(![eventId,ticketTypeId,reservationId].every(uuid)||!Number.isInteger(quantity)||quantity<1||quantity>10)return fail(400)
   // Keep the Test lock. No live credentials or browser-controlled return URLs.
   const pk=env('GENIUSPAY_SANDBOX_PUBLIC'),sk=env('GENIUSPAY_SANDBOX_PRIVATE')
   if(!env('PAYMENT_INBOX_JWT')||!env('PAYMENT_CALLER_JWT')||env('PAYMENT_INBOX_JWT')===env('PAYMENT_CALLER_JWT'))return fail()
   if(env('ALLOW_SANDBOX_CHECKOUT')!=='yes'||!pk?.startsWith('pk_sandbox_')||!sk?.startsWith('sk_sandbox_')||!env('GENIUSPAY_SANDBOX_WEBHOOK_SECRET'))return fail()
   // Confirm the merchant environment before reserving capacity or posting a payment.
   const merchantHeaders={'X-API-Key':pk,'X-API-Secret':sk}
   const account=await send('https://geniuspay.ci/api/v1/merchant/account',{
    method:'GET',headers:merchantHeaders,redirect:'error',signal:AbortSignal.timeout(8000)})
   if(!account.ok)return fail()
   const merchant=await account.json()
   if(merchant.success!==true||merchant.data?.environment!=='sandbox'||merchant.data?.status!=='active')return fail()
   const a=await rpc('checkout_once',{p_user_id:user.id,p_event_id:eventId,p_ticket_type_id:ticketTypeId,p_quantity:quantity,p_reservation_id:reservationId})
   if(a.action==='resume'&&checkoutLink(a.checkout_url)&&a.reference)return reply({checkoutUrl:a.checkout_url,reference:a.reference,ticketId:a.ticket_id})
   if(a.action!=='create'||!uuid(a.ticket_id)||!Number.isSafeInteger(a.amount)||a.amount<1)return fail(409)
   const res=await send('https://geniuspay.ci/api/v1/merchant/payments',{method:'POST',signal:AbortSignal.timeout(10000),redirect:'error',
    headers:{'Content-Type':'application/json','X-API-Key':pk,'X-API-Secret':sk},body:JSON.stringify({amount:a.amount,currency:'XOF',
     description:'Looga',success_url:origin+'/payment/success',error_url:origin+'/payment/error',
     metadata:{ticket_id:a.ticket_id,event_id:eventId,user_id:user.id,reservation_id:reservationId}})})
   if(!res.ok)return fail()
   const {data,success}=await res.json(),link=data?.checkout_url||data?.payment_url
   if(success!==true||data?.status!=='pending'||data.environment!=='sandbox'||typeof data.reference!=='string'||!/^[a-z0-9_-]{1,255}$/i.test(data.reference)||!checkoutLink(link)||
      data.amount!==a.amount||data.currency!=='XOF')return fail()
   const linked=await rpc('link_once',{p_ticket_id:a.ticket_id,p_reservation_id:reservationId,p_reference:data.reference,p_checkout_url:link,p_amount:a.amount})
   if(linked!=='linked')return fail(409)
   return reply({ticketId:a.ticket_id,checkoutUrl:link,reference:data.reference})
  }catch{return fail()}
 }
}
if(import.meta.main)Deno.serve(handler(k=>Deno.env.get(k)))
