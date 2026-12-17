'use client'
import {useEffect,useState,useRef} from 'react'
import {createClient} from '@/lib/supabase/client'
const audiences={owners:'Tous les organisateurs',verified:'Organisateurs vérifiés',unverified:'Organisateurs non vérifiés',selected:'Sélection d’organisations',agents:'Agents'}
const topics={info:'Informations générales',news:'Nouveautés',maintenance:'Maintenance',incident:'Incident technique',important:'Information importante',custom:'Message personnalisé'}
const routes={message:'Message interne',account:'Mon compte',events:'Événements',settings:'Paramètres'}
const empty={title:'',body:'',audience:'selected',targets:[] as string[],important:false,destination:'message',topic:'info'}
type Draft=typeof empty
type Campaign=Draft&{id:string;revision:number;state:'live'|'draft'|'scheduled'|'withdrawn';author:string;recipients:number;reads:number;due:string}
type Snapshot={uid:string;campaigns:Campaign[];organizations:{id:string;name:string}[]}
const labels={live:'Publiée',draft:'Brouillon',scheduled:'Programmée',withdrawn:'Retirée'}
export default function Communications(){
 const [data,set]=useState<Snapshot>(),[draft,edit]=useState<Draft>(empty),[selected,select]=useState<Campaign>(),[when,date]=useState(''),[busy,wait]=useState(false),[error,fail]=useState('')
 const lock=useRef(false)
 async function call(op:string,x:object={}){
  if(lock.current)return
  lock.current=true;wait(true);fail('')
  try{
   if(!['https://qkmfnrwqjmecpkgbjfjk.supabase.co', 'https://pqecuknwvwgdjjemfyjk.supabase.co'].includes(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ''))throw Error()
   const probe=await createClient().rpc('org08_ready')
   if(probe.error||probe.data!==true)throw Error()
   const result=await createClient().rpc('org08_campaign',{op,x})
   if(result.error||!result.data)throw Error()
   set(result.data);edit(empty);select(undefined);date('')
  }catch{fail('Action non confirmée. Vérifie le MFA, la disponibilité du service et la version du brouillon.')}
  finally{wait(false);lock.current=false}
 }
 useEffect(()=>{void call('list')},[])
 const update=(patch:Partial<Draft>)=>edit({...draft,...patch})
 return <div className="p-4 space-y-5 max-w-5xl mx-auto">
 <h1 className="text-2xl font-bold">Communications</h1>
 <p>Messages internes · Heure d’Abidjan · Aucun envoi par e-mail ou push.</p>
 {error&&<p role="alert">{error}</p>}
 <button className="btn" disabled={busy} onClick={()=>call('list')}>Actualiser et réinitialiser</button>
 {data&&<>
 <form onSubmit={e=>{e.preventDefault();void call(selected?'save':'create',{...draft,id:selected?.id??crypto.randomUUID(),revision:selected?.revision})}}>
 <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
 <div className="grid gap-3 min-w-0">
 <label>Titre<input className="input w-full" required maxLength={100} value={draft.title} onChange={e=>update({title:e.target.value})}/></label>
 <label>Message public<textarea className="textarea w-full" required maxLength={1500} value={draft.body} onChange={e=>update({body:e.target.value})}/></label>
 <label>Type<select className="select w-full" value={draft.topic} onChange={e=>update({topic:e.target.value})}>{Object.entries(topics).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 <label>Destinataires<select className="select w-full" value={draft.audience} onChange={e=>update({audience:e.target.value,targets:[],destination:'message'})}>{Object.entries(audiences).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {draft.audience==='selected'&&<div className="grid max-h-40 overflow-auto">{data.organizations.map(o=><label key={o.id}><input type="checkbox" checked={draft.targets.includes(o.id)} onChange={e=>update({targets:e.target.checked?[...draft.targets,o.id]:draft.targets.filter(t=>t!==o.id)})}/> {o.name}</label>)}</div>}
 <label>Destination<select className="select w-full" value={draft.destination} onChange={e=>update({destination:e.target.value})}>{Object.entries(routes).filter(([k])=>draft.audience!=='agents'||['account','message'].includes(k)).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select></label>
 <label><input type="checkbox" disabled={draft.topic==='important'} checked={draft.important||draft.topic==='important'} onChange={e=>update({important:e.target.checked})}/> Importante · obligatoire</label>
 <button className="btn btn-primary" disabled={draft.audience==='selected'&&!draft.targets.length}>Enregistrer le brouillon</button></div>
 <aside className="rounded-xl p-4 bg-base-200 min-w-0 break-words"><small>PRÉVISUALISATION · {audiences[draft.audience as keyof typeof audiences]}</small><h2 className="text-xl font-bold">{draft.title}</h2><p className="whitespace-pre-wrap">{draft.body}</p></aside>
 </fieldset></form>
 <h2 className="text-lg font-bold">Historique des 100 dernières communications</h2>
 <label>Programmation facultative · heure d’Abidjan <input className="input max-w-full" type="datetime-local" value={when} onChange={e=>date(e.target.value)}/></label>
 {data.campaigns.map(c=><article key={c.id} className="p-4 rounded-xl bg-base-200 break-words">
 <strong>{c.title} · {labels[c.state]}</strong><p>{c.body}</p>
 <p>{audiences[c.audience as keyof typeof audiences]} {c.audience==='selected'&&data.organizations.filter(o=>c.targets.includes(o.id)).map(o=>o.name).join(', ')} · {c.due&&new Date(c.due).toLocaleString('fr-FR',{timeZone:'Africa/Abidjan'})}</p>
 <p>{c.recipients} destinataires · {c.reads} lectures {c.recipients>0&&Math.round(c.reads*100/c.recipients)+' %'}</p>
 {c.author===data.uid&&c.state==='draft'&&<><button className="btn" disabled={busy} onClick={()=>{select(c);edit(c);window.scrollTo(0,0)}}>Modifier</button>
 <button className="btn btn-primary" disabled={busy||!!selected} onClick={()=>{if(confirm('Publier « '+c.title+' » pour '+audiences[c.audience as keyof typeof audiences]+(when?' le '+when:' maintenant')+' ?'))void call('send',{id:c.id,revision:c.revision,confirm:'PUBLIER',due:when?new Date(when+'Z').toISOString():null})}}>{when?'Programmer':'Publier'}</button></>}
 {c.author===data.uid&&['live','scheduled'].includes(c.state)&&<button className="btn" disabled={busy} onClick={()=>{if(confirm('Retirer cette communication ?'))void call('withdraw',{id:c.id,revision:c.revision})}}>Retirer</button>}
 </article>)}</>}
 </div>
}
