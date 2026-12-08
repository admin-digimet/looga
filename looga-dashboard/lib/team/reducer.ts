import type {Action,Outcome,State,Invitation} from './contracts'
import {agent,event,modifiable,operational,conflicts,coverage,effective} from './selectors'
import {validEmail,validIdentity} from './validation'
import {canMutate} from './permissions'
const H=3600000
const reject=(s:State,message:string):Outcome=>({state:s,ok:false,message})
function finish(s:State,next:State,action:string,id:string|null,detail:string,message:string,failed?:string[]):Outcome{
 return {state:{...next,serial:s.serial+1,history:[{id:'audit-'+s.serial,at:s.now,actor:'Organisateur (simulation)',action,agent:id,detail},...s.history]},ok:!failed?.length,message,failed}
}
const inviteStatus=(i:Invitation,now:number)=>i.status==='pending'&&i.expires<=now?'expired':i.status
export function transition(s:State,a:Action):Outcome{
 if(a.type==='tick'){if(!Number.isFinite(a.minutes)||a.minutes<0)return reject(s,'Durée invalide.');const now=s.now+a.minutes*60000;return {state:{...s,now,invitations:s.invitations.map(i=>({...i,status:inviteStatus(i,now)}))},ok:true,message:'Horloge simulée actualisée.'}}
 if(!canMutate(s))return reject(s,'Opération indisponible.')
 if(a.type==='invite'){
  const email=a.email.trim().toLowerCase()
  if(!validIdentity(a.first,a.last)||!validEmail(email))return reject(s,'Identité ou email invalide.')
  if(s.agents.some(x=>x.email.toLowerCase()===email)||s.invitations.some(i=>i.email.toLowerCase()===email&&inviteStatus(i,s.now)==='pending'))return reject(s,'Adresse déjà utilisée ou invitation en attente.')
  if(a.event&&!modifiable(event(s,a.event)))return reject(s,'Événement non éligible.')
  const sends=s.invitations.filter(i=>i.email.toLowerCase()===email).flatMap(i=>i.sends).filter(t=>t>s.now-24*H)
  if(sends.length>=5||sends.some(t=>s.now-t<60000))return reject(s,'Limite de renvoi atteinte.')
  if(s.invitations.flatMap(i=>i.sends).filter(t=>t>s.now-24*H).length>=100)return reject(s,'Limite organisation atteinte.')
  const inv:Invitation={id:'inv-'+s.serial,org:s.org,first:a.first.trim(),last:a.last.trim(),email,event:a.event,status:'pending',sent:s.now,expires:s.now+48*H,sends:[s.now]}
  return finish(s,{...s,invitations:[inv,...s.invitations]},'Invitation créée',null,email,'Invitation enregistrée (simulation).')
 }
 if(a.type==='resend'||a.type==='cancel'||a.type==='accept'){
  const i=s.invitations.find(x=>x.id===a.id&&x.org===s.org)
  if(!i)return reject(s,'Invitation inaccessible.')
  const status=inviteStatus(i,s.now)
  if(a.type==='accept'){
   if(status!=='pending'||s.agents.some(x=>x.email.toLowerCase()===i.email))return reject(s,'Invitation non utilisable.')
   const id='agent-'+s.serial
   return finish(s,{...s,agents:[{id,org:s.org,first:i.first,last:i.last,email:i.email,active:true,created:s.now},...s.agents],invitations:s.invitations.map(x=>x.id===i.id?{...x,status:'accepted'}:x)},'Invitation acceptée',id,i.email,'Compte activé en simulation. '+(i.event?'Première affectation à revérifier.':''))
  }
  if(a.type==='cancel'){
   if(status!=='pending')return reject(s,'Invitation non annulable.')
   return finish(s,{...s,invitations:s.invitations.map(x=>x.id===i.id?{...x,status:'cancelled'}:x)},'Invitation annulée',null,i.email,'Invitation annulée.')
  }
  if(!['pending','expired'].includes(status))return reject(s,'Créer une nouvelle invitation.')
  const sends=s.invitations.filter(x=>x.email===i.email).flatMap(x=>x.sends).filter(t=>t>s.now-24*H)
  if(sends.length>=5||sends.some(t=>s.now-t<60000)||s.invitations.flatMap(x=>x.sends).filter(t=>t>s.now-24*H).length>=100)return reject(s,'Limite de renvoi atteinte.')
  const next={...i,id:'inv-'+s.serial,status:'pending' as const,sent:s.now,expires:s.now+48*H,sends:[...i.sends,s.now]}
  return finish(s,{...s,invitations:s.invitations.map(x=>x.id===i.id?next:x)},'Invitation renouvelée',null,i.email,'Renvoi simulé ; ancien lien invalidé.')
 }
 if(a.type==='edit'){
  if(!agent(s,a.id)||!validIdentity(a.first,a.last))return reject(s,'Profil inaccessible ou invalide.')
  return finish(s,{...s,agents:s.agents.map(x=>x.id===a.id?{...x,first:a.first.trim(),last:a.last.trim()}:x)},'Profil modifié',a.id,'Identité','Profil actualisé.')
 }
 if(a.type==='assign'){
  const e=event(s,a.event)
  if(!modifiable(e)||!a.agents.length)return reject(s,'Événement ou sélection non éligible.')
  const ids=[...new Set(a.agents)]
  if(ids.some(id=>!agent(s,id)?.active))return reject(s,'Agent inactif ou inaccessible.')
  const fresh=ids.filter(id=>!s.assignments.some(x=>x.event===a.event&&x.agent===id&&x.enabled))
  if(!fresh.length)return {state:s,ok:true,message:'Affectations déjà enregistrées.'}
  if(fresh.some(id=>{const c=conflicts(s,id,a.event);return c.unknown||c.overlap.length>0})&&!a.acknowledge)return reject(s,'Confirmer la compatibilité horaire.')
  const failed=s.scenario==='ET20'&&fresh.length>1?[fresh[fresh.length-1]]:[]
  const success=fresh.filter(id=>!failed.includes(id))
  return finish(s,{...s,assignments:[...s.assignments.filter(x=>!(x.event===a.event&&success.includes(x.agent))),...success.map(id=>({agent:id,event:a.event,enabled:true}))]},'Affectation',success.length===1?success[0]:null,success.join(', ')+' → '+a.event,success.length+' affectation(s) enregistrée(s).'+(failed.length?' Échec simulé : '+failed.join(', '):''),failed)
 }
 if(a.type==='remove'){
  if(!agent(s,a.agent)||!modifiable(event(s,a.event)))return reject(s,'Affectation inaccessible.')
  const item=s.assignments.find(x=>x.agent===a.agent&&x.event===a.event)
  if(!item)return {state:s,ok:true,message:'Affectation déjà retirée.'}
  if(effective(s,item)&&coverage(s,a.event)===1&&!a.acknowledge)return reject(s,'Confirmer le retrait du dernier agent actif.')
  return finish(s,{...s,assignments:s.assignments.filter(x=>x!==item)},'Affectation retirée',a.agent,a.event,'Affectation retirée ; scans conservés.')
 }
 if(a.type==='status'){
  const p=agent(s,a.id)
  if(!p)return reject(s,'Compte inaccessible.')
  if(p.active===a.active)return {state:s,ok:true,message:'Statut déjà actualisé.'}
  const existing=s.assignments.filter(x=>x.agent===p.id)
  const restore=a.restore.filter(id=>existing.some(x=>x.event===id)&&modifiable(event(s,id)))
  if(a.active&&restore.some(id=>{const c=conflicts(s,p.id,id,restore);return c.unknown||c.overlap.length>0})&&!a.acknowledge)return reject(s,'Confirmer la compatibilité des affectations.')
  if(!a.active&&existing.some(x=>effective(s,x)&&(event(s,x.event)?.status==='live'||coverage(s,x.event)===1))&&!a.acknowledge)return reject(s,'Confirmer les conséquences opérationnelles.')
  return finish(s,{...s,agents:s.agents.map(x=>x.id===p.id?{...x,active:a.active}:x),assignments:s.assignments.map(x=>x.agent===p.id?{...x,enabled:a.active&&restore.includes(x.event)}:x)},a.active?'Compte réactivé':'Compte désactivé',p.id,a.reason.trim().slice(0,300),'Statut actualisé ; historique conservé.')
 }
 return reject(s,'Action inconnue.')
}
