import { corsHeaders } from "../_shared/cors.ts";
import { getAdminClient, getAuthUser, respond } from "../_shared/auth.ts";

// Dedicated sandbox only, never usable in production. Disabled unless explicitly configured.
const TEST_URL="https://qkmfnrwqjmecpkgbjfjk.supabase.co";
const BASE="https://geniuspay.ci/api/v1/merchant";
const callback=TEST_URL+"/functions/v1/df07-payment-sandbox/return";
const key=Deno.env.get("DF07_GENIUSPAY_SANDBOX_KEY")??"";
const secret=Deno.env.get("DF07_GENIUSPAY_SANDBOX_SECRET")??"";
const hook=Deno.env.get("DF07_GENIUSPAY_SANDBOX_WEBHOOK_SECRET")??"";
const enabled=()=>Deno.env.get("SUPABASE_URL")?.replace(/\/$/,"")===TEST_URL && Deno.env.get("DF07_SANDBOX_ENABLED")==="yes" && key.startsWith("pk_sandbox_") && secret.startsWith("sk_sandbox_") && hook.startsWith("whsec_sandbox_") && key.length>15 && secret.length>15 && hook.length>17;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUUID=(v:unknown)=>typeof v==="string"&&uuid.test(v);
function safeCheckout(value:unknown):value is string{
 if(typeof value!=="string")return false;
 try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password&&(!u.port||u.port==="443")&&["geniuspay.ci","pay.genius.ci"].includes(u.hostname);}catch{return false;}
}
async function merchant(path:string,body?:unknown){
 const res=await fetch(BASE+path,{method:body===undefined?"GET":"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{"Content-Type":"application/json","X-API-Key":key,"X-API-Secret":secret},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const result=await res.json();
 if(!res.ok||result?.success!==true)throw Error("Sandbox response not confirmed");
 return result.data;
}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:corsHeaders});
 const path=new URL(req.url).pathname.replace(/^(?:\/functions\/v1)?\/df07-payment-sandbox(?=\/|$)/,"");
 if(req.method==="GET"&&path==="/health")return respond({environment:"sandbox",enabled:enabled(),externalLiveAllowed:false});
 if(req.method==="GET"&&["/return/success","/return/error"].includes(path))return respond({environment:"sandbox",message:"Retour de simulation. Le statut financier doit être vérifié côté serveur."});
 if(!enabled())return respond({error:"Sandbox non configuré",environment:"sandbox"},503);
 try{
  if(req.method==="POST"&&path==="/init"){
   const {user,error}=await getAuthUser(req);if(error||!user)return respond({error:"Non autorisé"},401);
   const body=await req.json();const {eventId,ticketTypeId,reservationId,quantity=1}=body;
   if(![eventId,ticketTypeId,reservationId].every(isUUID)||!Number.isInteger(quantity)||quantity<1||quantity>10)return respond({error:"Réservation invalide"},422);
   const admin=getAdminClient();
   const {data:tt,error:ttError}=await admin.from("ticket_types").select("id,price,name,is_active,events!inner(id,title,status,end_at,organizers!inner(user_id,is_approved,is_suspended))").eq("id",ticketTypeId).eq("event_id",eventId).single();
   const e=tt?.events;const o=e?.organizers;
   if(ttError||!tt||!e?.title?.startsWith("DF07-SANDBOX-")||o?.user_id!==user.id||o?.is_approved!==true||o?.is_suspended!==false||e.status!=="published"||!tt.is_active||tt.price<=0)return respond({error:"Événement de recette non autorisé"},404);
   if(!e.end_at||!Number.isFinite(Date.parse(e.end_at))||Date.now()>=Date.parse(e.end_at))return respond({error:"Événement terminé ou fin non renseignée"},409);
   const amount=tt.price*quantity+Math.round(tt.price*quantity*0.02);
   if(!Number.isSafeInteger(amount)||amount<200)return respond({error:"Montant sandbox invalide"},422);
   // Confirm provider environment before creating any local reservation.
   const account=await merchant("/account");
   if(account?.environment!=="sandbox")return respond({error:"Environnement marchand non sandbox"},503);
   const {data:rows,error:claimError}=await admin.rpc("df07_begin_checkout",{p_user_id:user.id,p_event_id:eventId,p_ticket_type_id:ticketTypeId,p_quantity:quantity,p_reservation_id:reservationId});
   if(claimError)return respond({error:"Réservation indisponible"},409);
   const claim=Array.isArray(rows)?rows[0]:rows;
   const uncertain=()=>respond({error:"Tentative à rapprocher, ne pas recréer",reservationId},409);
   if(!claim?.ticket_id||claim.amount!==amount)return uncertain();
   if(claim.action==="resume"&&safeCheckout(claim.checkout_url)&&claim.reference)return respond({environment:"sandbox",reference:claim.reference,checkoutUrl:claim.checkout_url,amount:claim.amount,ticketId:claim.ticket_id});
   if(claim.action!=="create")return uncertain();
   let p:any;
   try{p=await merchant("/payments",{amount:claim.amount,currency:"XOF",description:"DF07 - recette sandbox Looga",customer:{name:"DF07 Synthetic"},success_url:callback+"/success",error_url:callback+"/error",metadata:{df07_mode:"sandbox",reservation_id:reservationId,ticket_id:claim.ticket_id,user_id:user.id,event_id:eventId}});}catch{return uncertain();}
   const checkout=p?.checkout_url??p?.payment_url;
   if(p?.environment!=="sandbox"||p.currency!=="XOF"||p.amount!==claim.amount||typeof p.reference!=="string"||!p.reference||!safeCheckout(checkout))return uncertain();
   const {data:linked,error:linkError}=await admin.rpc("df07_link_checkout",{p_ticket_id:claim.ticket_id,p_reservation_id:reservationId,p_reference:p.reference,p_checkout_url:checkout,p_amount:claim.amount});
   if(linkError||linked!=="linked")return uncertain();
   return respond({environment:"sandbox",reference:p.reference,checkoutUrl:checkout,amount:claim.amount,ticketId:claim.ticket_id});
  }
  if(req.method==="POST"&&path==="/webhook"){
   const sig=req.headers.get("X-Webhook-Signature")??"",ts=req.headers.get("X-Webhook-Timestamp")??"";
   if(!/^[a-fA-F0-9]{64}$/.test(sig)||!/^\d{10}$/.test(ts))return respond({error:"Signature invalide"},401);
   if(Math.abs(Math.floor(Date.now()/1000)-Number(ts))>300)return respond({error:"Notification expirée"},400);
   const raw=await req.text(),enc=new TextEncoder();
   const hmac=await crypto.subtle.importKey("raw",enc.encode(hook),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
   if(!await crypto.subtle.verify("HMAC",hmac,Uint8Array.from(sig.match(/.{2}/g)!,x=>parseInt(x,16)),enc.encode(ts+"."+raw)))return respond({error:"Signature invalide"},401);
   let body:any;try{body=JSON.parse(raw);}catch{return respond({error:"JSON invalide"},400);}
   if(req.headers.get("X-Webhook-Environment")!=="sandbox"||body?.environment!=="sandbox"||req.headers.get("X-Webhook-Event")!==body?.event)return respond({error:"Environnement ou événement invalide"},400);
   if(body.event==="webhook.test")return respond({received:true,environment:"sandbox",test:true});
   if(!["payment.success","payment.failed"].includes(body.event))return respond({received:true,ignored:true});
   const p=body.data,m=p?.metadata;
   if(m?.df07_mode!=="sandbox"||![m.reservation_id,m.ticket_id,m.user_id,m.event_id].every(isUUID)||typeof p.reference!=="string"||!p.reference||!Number.isSafeInteger(p.amount)||p.amount<=0||p.currency!=="XOF"||p.status!==(body.event==="payment.success"?"completed":"failed"))return respond({error:"Données de recette invalides"},422);
   const {data:result,error}=await getAdminClient().rpc("df07_reconcile_signed_payment",{p_reservation_id:m.reservation_id,p_ticket_id:m.ticket_id,p_user_id:m.user_id,p_event_id:m.event_id,p_reference:p.reference,p_event:body.event,p_amount:p.amount,p_currency:p.currency,p_payload:{environment:"sandbox",event:body.event,reference:p.reference,amount:p.amount,currency:p.currency,status:p.status,metadata:m}});
   if(error)return respond({error:"Rapprochement nécessaire"},409);
   if(!["processed","already_processed"].includes(result))return respond({error:"Confirmation indisponible"},500);
   return respond({received:true,environment:"sandbox",result});
  }
  return respond({error:"Route introuvable"},404);
 }catch{return respond({error:"Recette sandbox indisponible"},503);}
});
