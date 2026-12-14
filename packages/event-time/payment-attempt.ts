export interface CheckoutScope { environment:string; userId:string; eventId:string; ticketTypeId:string; quantity:number }
export interface CheckoutResult { checkoutUrl:string; reference:string }
export interface AttemptStorage { get(key:string):Promise<string|null>; set(key:string,value:string):Promise<void> }
interface Attempt { id:string; reference?:string }
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function attemptKey(s:CheckoutScope):string {
 if(!s.environment||!uuid.test(s.userId)||!uuid.test(s.eventId)||!uuid.test(s.ticketTypeId)||!Number.isInteger(s.quantity)||s.quantity<1||s.quantity>10)throw Error('Réservation invalide.');
 const encoded=Array.from(s.environment).map(c=>c.codePointAt(0)!.toString(16)).join('-');
 return ['looga.checkout.v1',encoded,s.userId,s.eventId,s.ticketTypeId,s.quantity].join('.');
}
function decode(raw:string|null):Attempt|null {
 if(raw===null)return null; const a=JSON.parse(raw);
 if(!a||typeof a.id!=='string'||!uuid.test(a.id)||(a.reference!==undefined&&(typeof a.reference!=='string'||!a.reference)))throw Error('Réservation locale illisible. Contacte le support avant de réessayer.');
 return {id:a.id,reference:a.reference};
}
export function createCheckoutCoordinator(storage:AttemptStorage,newId:()=>string){
 const running=new Map<string,Promise<CheckoutResult>>();
 return function checkout(scope:CheckoutScope,options:{isCurrent:()=>boolean;status:(reference:string)=>Promise<string|null>;recover?:(reservationId:string)=>Promise<{status:string;reference?:string|null;checkoutUrl?:string|null}|null>;send:(reservationId:string)=>Promise<CheckoutResult>}):Promise<CheckoutResult>{
  const key=attemptKey(scope); const existing=running.get(key);if(existing)return existing;
  const task=(async()=>{
   if(!options.isCurrent())throw Error('SESSION_EXPIRED');
   let attempt=decode(await storage.get(key));
   if(attempt&&!attempt.reference&&options.recover){
    const recovered=await options.recover(attempt.id).catch(()=>null);
    if(!options.isCurrent())throw Error('SESSION_EXPIRED');
    if(recovered?.reference){
      attempt={id:attempt.id,reference:recovered.reference};await storage.set(key,JSON.stringify(attempt));
      if(recovered.status==='success'||recovered.status==='failed')throw Error(recovered.status==='success'?'Paiement déjà confirmé. Consulte tes billets avant tout nouvel achat.':'Échec confirmé. Tu peux effectuer un nouvel achat.');
      if(recovered.status==='pending'&&recovered.checkoutUrl?.startsWith('https://'))return {reference:recovered.reference,checkoutUrl:recovered.checkoutUrl};
    }
   }else if(attempt?.reference){const status=await options.status(attempt.reference).catch(()=>null);if(status==='success'||status==='failed')attempt=null;}
   if(!options.isCurrent())throw Error('SESSION_EXPIRED');
   if(!attempt){const id=newId();if(!uuid.test(id))throw Error('Identifiant de réservation invalide.');attempt={id};await storage.set(key,JSON.stringify(attempt));}
   if(!options.isCurrent())throw Error('SESSION_EXPIRED');
   const result=await options.send(attempt.id);
   if(!options.isCurrent())throw Error('SESSION_EXPIRED');
   if(!result.reference||!result.checkoutUrl.startsWith('https://'))throw Error('Réponse de paiement invalide.');
   await storage.set(key,JSON.stringify({id:attempt.id,reference:result.reference}));return result;
  })();
  running.set(key,task);const clear=()=>{if(running.get(key)===task)running.delete(key);};void task.then(clear,clear);return task;
 };
}

// Keep the free issuance intent until the authenticated server confirms a ticket.
export function freeCoordinator(storage:AttemptStorage,newId:()=>string) {
 const pending=new Map<string,Promise<{ticketId:string;ticketNumber:string;qrCode:string}>>()
 return function reserve(scope:CheckoutScope,current:()=>boolean,send:(id:string)=>Promise<{ticketId:string;ticketNumber:string;qrCode:string}>){
  const key='free.'+attemptKey(scope)
  const old=pending.get(key)
  if(old)return old
  const task=(async()=>{
   if(!current())throw Error('SESSION_EXPIRED')
   const raw=await storage.get(key)
   const id=raw||newId()
   if(!uuid.test(id))throw Error('Réservation illisible. Contacte le support.')
   await storage.set(key,id)
   if(!current())throw Error('SESSION_EXPIRED')
   const ticket=await send(id)
   if(!current()||!ticket.ticketId||!ticket.qrCode)throw Error('Émission à vérifier dans Mes billets.')
   await storage.set(key,'')
   return ticket
  })()
  pending.set(key,task)
  const clear=()=>pending.delete(key)
  void task.then(clear,clear)
  return task
 }
}
