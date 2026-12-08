/** T02.18 — deterministic local demonstration only; no transport, persistence or real credentials. */
import {validEmail,validIdentity} from './validation'
export const HOUR=3600000, DAY=24*HOUR, TTL=48*HOUR, DELAY=60000
export type Status='pending'|'accepted'|'cancelled'|'expired'
export type Fault='none'|'delivery'|'auth'|'profile'|'staff'|'finalize'|'existing'
export type Phase='none'|'auth'|'profile'|'staff'|'complete'
export type Invitation={id:string;org:string;first:string;last:string;email:string;event:string|null;version:number;issued:number;expires:number;status:Status;delivery:'sent'|'failed';phase:Phase;planned:'none'|'review'|'ineligible';acceptedAt?:number}
export type DemoEvent={id:string;org:string;title:string;eligible:boolean}
export type DemoAgent={id:string;org:string;email:string;invitationId:string;role:'staff';active:true}
export type State={now:number;org:string;serial:number;invitations:Invitation[];sends:{org:string;email:string;at:number}[];agents:DemoAgent[];events:DemoEvent[];audit:{id:string;action:string;at:number}[];notice:{ok:boolean;text:string}|null}
export type Link={id:string;version:number}
export type Action=
 |{type:'create';org:string;first:string;last:string;email:string;event:string|null;fault?:Fault}
 |{type:'resend';org:string;id:string;fault?:Fault}
 |{type:'cancel';org:string;id:string}
 |{type:'accept';link:Link;password:string;confirmation:string;fault?:Fault}
 |{type:'advance';minutes:number}
 |{type:'event';org:string;id:string;eligible:boolean}
export const initial=():State=>({now:Date.UTC(2026,11,8,10),org:'demo-org',serial:1,invitations:[],sends:[],agents:[],events:[{id:'night',org:'demo-org',title:'Abidjan Night Session',eligible:true},{id:'live',org:'demo-org',title:'Abidjan Live Festival',eligible:true},{id:'foreign',org:'other-org',title:'Événement externe',eligible:true}],audit:[],notice:null})
export const passwordRules=(p:string)=>[p.length>=8&&p.length<=128,/[A-Z]/.test(p),/[a-z]/.test(p),/[0-9]/.test(p),/[^A-Za-z0-9\s]/.test(p)]
export const statusOf=(i:Invitation,now:number):Status=>i.status==='pending'&&now>=i.expires?'expired':i.status
export function inspect(s:State,link:Link|null):{state:'invalid'|'superseded'|Status;invitation?:Invitation}{
 if(!link)return {state:'invalid'}
 const i=s.invitations.find(x=>x.id===link.id&&x.org===s.org)
 if(!i)return {state:'invalid'}
 if(i.version!==link.version)return {state:'superseded'}
 return {state:statusOf(i,s.now),invitation:i}
}
const message=(s:State,ok:boolean,text:string):State=>({...s,notice:{ok,text}})
const record=(s:State,i:Invitation,action:string,text:string,ok=true):State=>message({...s,invitations:s.invitations.map(x=>x.id===i.id?i:x),audit:[{id:i.id,action,at:s.now},...s.audit]},ok,text)
const expire=(s:State):State=>({...s,invitations:s.invitations.map(i=>statusOf(i,s.now)==='expired'?{...i,status:'expired',phase:'none'}:i)})
const normalized=(v:string)=>v.trim().toLowerCase()
// Only reserved demonstration domains; no real recipient or password is needed.
const fictiveEmail=(v:string)=>validEmail(v)&&/(?:@example\.(?:com|org|net)|@[^@]+\.(?:invalid|test))$/i.test(v)
const eligible=(s:State,id:string|null)=>id===null||s.events.some(e=>e.id===id&&e.org===s.org&&e.eligible)
function canSend(s:State,email:string){
 const window=s.sends.filter(x=>x.org===s.org&&x.at>s.now-DAY&&x.at<=s.now)
 const recipient=window.filter(x=>x.email===email)
 return window.length<100&&recipient.length<5&&!recipient.some(x=>s.now-x.at<DELAY)
}
function send(s:State,i:Invitation,fault:Fault|undefined,created:boolean):State{
 const next:Invitation={...i,status:'pending',issued:s.now,expires:s.now+TTL,version:created?1:i.version+1,phase:'none',delivery:fault==='delivery'?'failed':'sent'}
 const changed={...s,serial:created?s.serial+1:s.serial,invitations:created?[next,...s.invitations]:s.invitations.map(x=>x.id===i.id?next:x),sends:[...s.sends,{org:s.org,email:i.email,at:s.now}],audit:[{id:i.id,action:created?'created':'resent',at:s.now},...s.audit]}
 return message(changed,next.delivery==='sent',next.delivery==='sent'?'Invitation enregistrée · email simulé.':'Invitation enregistrée · échec de livraison simulé.')
}
export function transition(previous:State,a:Action):State{
 const s=expire(previous)
 if(a.type==='advance'){
  if(!Number.isFinite(a.minutes)||a.minutes<0||a.minutes>10080)return message(s,false,'Durée invalide.')
  return message(expire({...s,now:s.now+a.minutes*60000}),true,'Horloge de démonstration actualisée.')
 }
 if(a.type!=='accept'&&a.org!==s.org)return message(s,false,'Ressource inaccessible.')
 if(a.type==='event')return message({...s,events:s.events.map(e=>e.id===a.id&&e.org===s.org?{...e,eligible:a.eligible}:e)},true,'Éligibilité simulée actualisée.')
 if(a.type==='create'){
  const email=normalized(a.email)
  if(!validIdentity(a.first,a.last)||!fictiveEmail(email))return message(s,false,'Identité ou adresse fictive invalide.')
  if(s.agents.some(x=>x.email===email)||s.invitations.some(i=>i.org===s.org&&i.email===email&&i.status==='pending'))return message(s,false,'Adresse déjà utilisée ou invitation en attente.')
  if(!eligible(s,a.event))return message(s,false,'Événement inaccessible ou non éligible.')
  if(!canSend(s,email))return message(s,false,'Limite d’envoi atteinte.')
  return send(s,{id:'demo-'+s.serial,org:s.org,first:a.first.trim(),last:a.last.trim(),email,event:a.event,version:1,issued:s.now,expires:s.now+TTL,status:'pending',delivery:'sent',phase:'none',planned:'none'},a.fault,true)
 }
 if(a.type==='resend'||a.type==='cancel'){
  const i=s.invitations.find(x=>x.id===a.id&&x.org===s.org)
  if(!i)return message(s,false,'Invitation inaccessible.')
  if(a.type==='cancel')return i.status==='pending'?record(s,{...i,status:'cancelled',phase:'none'},'cancelled','Invitation annulée ; accès refusé.'):message(s,false,'Invitation non annulable.')
  if(!['pending','expired'].includes(i.status)||i.phase!=='none')return message(s,false,'Invitation non renouvelable ; terminer ou annuler la reprise.')
  if(s.agents.some(x=>x.email===i.email)||s.invitations.some(x=>x.id!==i.id&&x.org===s.org&&x.email===i.email&&x.status==='pending'))return message(s,false,'Adresse déjà utilisée ou invitation en attente.')
  if(!canSend(s,i.email))return message(s,false,'Limite d’envoi atteinte.')
  return send(s,i,a.fault,false)
 }
 if(a.type==='accept'){
  const checked=inspect(s,a.link),i=checked.invitation
  if(checked.state==='accepted')return message(s,false,'Lien déjà utilisé. Le compte de démonstration est activé.')
  if(checked.state!=='pending'||!i)return message(s,false,'Lien invalide, remplacé, annulé ou expiré.')
  if(!passwordRules(a.password).every(Boolean)||a.password!==a.confirmation)return message(s,false,'Mot de passe ou confirmation invalide.')
  if(a.fault==='existing'||s.agents.some(x=>x.email===i.email&&x.invitationId!==i.id))return message(s,false,'Compte existant : vérification manuelle requise. Aucun écrasement.')
  // Each simulated checkpoint records progress, not a password, token or active account.
  let next={...i}
  if(next.phase==='none'){if(a.fault==='auth')return record(s,next,'auth_failed','Création Auth simulée interrompue ; réessayer.',false);next.phase='auth'}
  if(next.phase==='auth'){if(a.fault==='profile')return record(s,next,'profile_failed','Profil non associé ; reprise possible, aucun accès.',false);next.phase='profile'}
  if(next.phase==='profile'){if(a.fault==='staff')return record(s,next,'staff_failed','Compte agent non associé ; reprise possible, aucun accès.',false);next.phase='staff'}
  if(a.fault==='finalize')return record(s,next,'finalize_failed','Finalisation interrompue ; reprise possible, aucun accès.',false)
  const agent:DemoAgent={id:'staff-'+i.id,org:s.org,email:i.email,invitationId:i.id,role:'staff',active:true}
  next={...next,status:'accepted',phase:'complete',acceptedAt:s.now,planned:i.event===null?'none':eligible(s,i.event)?'review':'ineligible'}
  return record({...s,agents:[...s.agents,agent]},next,'accepted','Compte de démonstration activé.')
 }
 return message(s,false,'Opération inconnue.')
}
export function emailPreview(i:Invitation){
 return {subject:'Vous êtes invité à rejoindre Looga',greeting:'Bonjour '+i.first+',',body:'Vous avez été invité à rejoindre l’équipe de contrôle de Abidjan Events. Activez votre compte pour commencer.',cta:'Activer mon compte',footer:'Ce lien est valable pendant 48 heures. Si vous n’attendiez pas cette invitation, ignorez cet email.'}
}
// No live implementation is exported. This is a local adapter boundary only.
export const invitationPreviewProvider={initial,dispatch:transition,inspect,emailPreview}
export const activationReady=(s:State,id:string)=>s.invitations.some(i=>i.id===id&&i.org===s.org&&i.status==='accepted'&&i.phase==='complete')&&s.agents.some(a=>a.invitationId===id&&a.org===s.org&&a.active&&a.role==='staff')
