/** T02.19 isolated specification model. No live transport or native persistence. */
export type Scope={org:string;agent:string;event:string;device:string}
export type Ticket={id:string;event:string;status:'valid'|'used'|'pending'|'cancelled'|'expired';capacity:number;admitted:number}
export type Result='valid'|'duplicate'|'invalid'|'provisional'|'error'|'denied'
export type Reply={result:Result;message:string;quantity:number}
export type Operation={id:string;scope:Scope;ticket:string;quantity:number;at:number;grantVersion:number|null}
export type Receipt={op:Operation;reply:Reply;origin:'online'|'offline';at:number}
export type Pending={op:Operation;status:'pending'|'retry'|'confirmed'|'rejected';reply?:Reply}
export type Grant={scope:Scope;issued:number;expires:number;version:number;sessionUntil:number;cache:Ticket[]}
export type State={now:number;scope:Scope;online:boolean;session:boolean;sessionUntil:number;active:boolean;assigned:boolean;eligible:boolean;orgAllowed:boolean;durable:boolean;cacheValid:boolean;clockValid:boolean;version:number;serial:number;tickets:Ticket[];grant:Grant|null;issuedGrants:Omit<Grant,'cache'>[];queue:Pending[];receipts:Receipt[];last:Reply|null;log:{action:string;at:number;id?:string}[]}
export type Action=
 |{type:'flag';key:'online'|'session'|'active'|'assigned'|'eligible'|'orgAllowed'|'durable'|'cacheValid'|'clockValid';value:boolean}
 |{type:'advance';minutes:number}
 |{type:'grant'}
 |{type:'switch';agent:string;org:string;event:string}
 |{type:'scan';ticket:string;quantity:number;fault?:boolean;lostReply?:boolean}
 |{type:'sync';fault?:boolean;limit?:number}
 |{type:'retry';id:string}
 |{type:'restart'}
export const TTL=15*60000
const scopeA:Scope={org:'org-demo',agent:'agent-demo',event:'event-demo',device:'device-demo'}
export const initial=():State=>({now:Date.UTC(2026,11,8,20),scope:{...scopeA},online:true,session:true,sessionUntil:Date.UTC(2026,11,9,0),active:true,assigned:true,eligible:true,orgAllowed:true,durable:true,cacheValid:true,clockValid:true,version:1,serial:1,tickets:[
 {id:'B-001',event:'event-demo',status:'valid',capacity:1,admitted:0},
 {id:'B-002',event:'event-demo',status:'used',capacity:1,admitted:1},
 {id:'B-003',event:'event-demo',status:'pending',capacity:1,admitted:0},
 {id:'B-004',event:'event-demo',status:'cancelled',capacity:1,admitted:0},
 {id:'B-005',event:'event-demo',status:'valid',capacity:3,admitted:0},
 {id:'B-006',event:'event-demo',status:'expired',capacity:1,admitted:0},
 {id:'B-007',event:'event-foreign',status:'valid',capacity:1,admitted:0},
 {id:'B-008',event:'event-demo',status:'valid',capacity:0,admitted:0}
],grant:null,issuedGrants:[],queue:[],receipts:[],last:null,log:[]})
const same=(a:Scope,b:Scope)=>a.org===b.org&&a.agent===b.agent&&a.event===b.event&&a.device===b.device
const reply=(result:Result,message:string,quantity=0):Reply=>({result,message,quantity})
const show=(s:State,r:Reply)=>({...s,last:r})
const audit=(s:State,action:string,id?:string):State=>({...s,log:[...s.log,{action,at:s.now,...(id?{id}:{})}]})
export const authorized=(s:State,scope=s.scope)=>same(scope,s.scope)&&scope.org===scopeA.org&&scope.agent===scopeA.agent&&scope.event===scopeA.event&&s.session&&s.now<s.sessionUntil&&s.active&&s.assigned&&s.eligible&&s.orgAllowed
export function offlineAllowed(s:State){
 const g=s.grant
 // No fresh remote state is assumed during a disconnection; use only the last grant.
 return !s.online&&!!g&&same(g.scope,s.scope)&&s.session&&s.clockValid&&s.cacheValid&&s.durable&&s.now>=g.issued&&s.now<g.expires&&s.now<g.sessionUntil&&s.now<s.sessionUntil
}
function decision(ticket:Ticket|undefined,quantity:number):Reply{
 if(!Number.isSafeInteger(quantity)||quantity<1)return reply('error','Quantité invalide.')
 if(!ticket||!['valid','used'].includes(ticket.status))return reply('invalid','Billet absent ou non admissible.')
 if(!Number.isSafeInteger(ticket.capacity)||!Number.isSafeInteger(ticket.admitted)||ticket.capacity<1||ticket.admitted<0||ticket.admitted>ticket.capacity)return reply('error','Capacité non vérifiable.')
 if(ticket.status==='used'||ticket.admitted===ticket.capacity)return reply('duplicate','Billet déjà utilisé.')
 if(quantity>ticket.capacity-ticket.admitted)return reply('invalid','Quantité supérieure aux places restantes.')
 return reply('valid','Admission confirmée.',quantity)
}
const consume=(tickets:Ticket[],id:string,event:string,n:number):Ticket[]=>tickets.map(t=>t.id===id&&t.event===event?{...t,admitted:t.admitted+n,status:t.admitted+n===t.capacity?'used':t.status}:t)
const matches=(a:Operation,b:Operation)=>same(a.scope,b.scope)&&a.ticket===b.ticket&&a.quantity===b.quantity&&a.at===b.at&&a.grantVersion===b.grantVersion
/** Atomic server double: a failed write leaves both the ticket and receipt unchanged. */
export function commitOperation(s:State,op:Operation,origin:'online'|'offline',fault=false):State{
 if(!s.online)return show(s,reply('error','Serveur indisponible.'))
 if(!same(op.scope,s.scope))return show(s,reply('denied','Opération inaccessible.'))
 const prior=s.receipts.find(r=>r.op.id===op.id)
 if(prior){if(!authorized(s,op.scope))return show(s,reply('denied','Autorisation de reprise refusée.'));if(!matches(prior.op,op))return show(audit(s,'id_conflict',op.id),reply('denied','Identifiant d’opération contradictoire.'));return show(s,prior.reply)}
 const permitted=authorized(s,op.scope)
 if(!permitted&&origin==='online')return show(audit(s,'denied',op.id),reply('denied','Autorisation refusée.'))
 // A previously queued operation is evaluated with current authorization.
 // Rejection is durable, not silently discarded. A scope mismatch never reveals receipts.
 if(origin==='offline'&&(!s.session||s.now>=s.sessionUntil))return show(s,reply('error','Session requise pour la réconciliation.'))
 let r=permitted?decision(s.tickets.find(t=>t.id===op.ticket&&t.event===op.scope.event),op.quantity):reply('denied','Droits révoqués : opération à réconcilier.')
 if(origin==='offline'&&(!s.issuedGrants.some(g=>same(g.scope,op.scope)&&g.version===op.grantVersion&&op.at>=g.issued&&op.at<g.expires&&op.at<g.sessionUntil)||op.grantVersion!==s.version))r=reply('denied','Autorisation modifiée : opération à réconcilier.')
 if(fault||r.result==='error')return show(s,reply('error','Transaction non confirmée ; réessayer.'))
 const tickets=r.result==='valid'?consume(s.tickets,op.ticket,op.scope.event,r.quantity):s.tickets
 return show(audit({...s,tickets,receipts:[...s.receipts,{op,reply:r,origin,at:s.now}]},'receipt',op.id),r)
}
const visibleQueue=(s:State)=>s.queue.filter(q=>same(q.op.scope,s.scope))
export function metrics(s:State){
 const receipts=s.receipts.filter(r=>r.op.scope.org===s.scope.org&&r.op.scope.agent===s.scope.agent&&r.op.scope.event===s.scope.event)
 const q=visibleQueue(s)
 return {confirmed:receipts.filter(r=>['valid','duplicate','invalid'].includes(r.reply.result)).length,admissions:receipts.reduce((n,r)=>n+r.reply.quantity,0),duplicates:receipts.filter(r=>r.reply.result==='duplicate').length,rejected:q.filter(x=>x.status==='rejected').length,pending:q.filter(x=>x.status==='pending'||x.status==='retry').length,organizerPending:null,unattributed:0}
}
export function transition(s:State,a:Action):State{
 if(a.type==='flag'){
  const revoked=['active','assigned','eligible','orgAllowed'].includes(a.key)&&s[a.key]!==a.value
  const next={...s,[a.key]:a.value,version:revoked?s.version+1:s.version}
  // A lost session or account switch invalidates local grants. Remote revocation while
  // offline is not knowable; the server version changes but the cached grant does not.
  return {...next,grant:a.key==='session'&&!a.value?null:next.grant,last:null}
 }
 if(a.type==='advance')return Number.isFinite(a.minutes)&&a.minutes>=0&&a.minutes<=10080?{...s,now:s.now+a.minutes*60000,last:null}:show(s,reply('error','Durée invalide.'))
 if(a.type==='switch')return {...s,scope:{org:a.org,agent:a.agent,event:a.event,device:s.scope.device},grant:null,last:null}
 if(a.type==='restart'){
  // Explicit storage double: only durable fixture records survive; no real disk access.
  return {...s,queue:s.durable?JSON.parse(JSON.stringify(s.queue)) as Pending[]:s.queue,grant:null,last:null}
 }
 if(a.type==='grant'){
  if(!s.online||!authorized(s)||!s.durable||!s.cacheValid||!s.clockValid)return show(s,reply('denied','Autorisation temporaire indisponible.'))
  const issued={scope:{...s.scope},issued:s.now,expires:Math.min(s.now+TTL,s.sessionUntil),sessionUntil:s.sessionUntil,version:s.version}
  return {...s,grant:{...issued,cache:s.tickets.filter(t=>t.event===s.scope.event).map(t=>({...t}))},issuedGrants:[...s.issuedGrants,issued],last:null}
 }
 if(a.type==='scan'){
  const op:Operation={id:'DEMO-'+s.serial,scope:{...s.scope},ticket:a.ticket,quantity:a.quantity,at:s.now,grantVersion:s.online?null:s.grant?.version??null}
  let next={...s,serial:s.serial+1}
  if(s.online){
   next=commitOperation(next,op,'online',a.fault)
   if(a.lostReply&&next.receipts.some(r=>r.op.id===op.id)){
    return show({...next,queue:[...next.queue,{op,status:'retry'}]},reply('error','Réponse perdue : résultat à récupérer.'))
   }
   return next
  }
  if(!offlineAllowed(s)||!s.grant)return show(next,reply('denied','Contrôle hors ligne interdit.'))
  const r=decision(s.grant.cache.find(t=>t.id===op.ticket&&t.event===op.scope.event),op.quantity)
  if(r.result==='error'||a.fault)return show(next,reply('error','Opération locale non enregistrée.'))
  const cache=r.result==='valid'?consume(s.grant.cache,op.ticket,op.scope.event,r.quantity):s.grant.cache
  return show(audit({...next,grant:{...s.grant,cache},queue:[...s.queue,{op,status:'pending'}]},'queued',op.id),reply('provisional',r.result==='valid'?'Contrôle provisoire : admission non confirmée.':r.result==='duplicate'?'Doublon local provisoire.':'Refus local provisoire.',0))
 }
 if(a.type==='sync'||a.type==='retry'){
  if(!s.online||!s.session||s.now>=s.sessionUntil||!s.durable)return show(s,reply('error','Synchronisation indisponible.'))
  let next=s
  const candidates=visibleQueue(s).filter(q=>['pending','retry'].includes(q.status)&&(a.type!=='retry'||q.op.id===a.id))
  const limit=a.type==='sync'?(a.limit??candidates.length):1
  for(const q of candidates.slice(0,limit)){
   next=commitOperation(next,q.op,q.op.grantVersion===null?'online':'offline',a.type==='sync'&&!!a.fault)
   const receipt=next.receipts.find(r=>r.op.id===q.op.id&&matches(r.op,q.op))
   const acknowledged=!!receipt&&next.last===receipt.reply
   const status:Pending['status']=!acknowledged?'retry':receipt.reply.result==='valid'||receipt.reply.result==='duplicate'||receipt.reply.result==='invalid'?'confirmed':'rejected'
   next={...next,queue:next.queue.map(x=>x.op.id===q.op.id?{...x,status,reply:acknowledged?receipt.reply:undefined}:x)}
  }
  return next
 }
 return s
}
export const scanPreviewProvider={initial,dispatch:transition,metrics,authorized,offlineAllowed}
