'use client'
import {useEffect,useRef,useState} from 'react'
import type {Dataset,DemoEvent} from '@/lib/events/types'
import {teamModel,changeAssignment,canManageTeam} from '@/lib/events/team-model'
const date=(v:string)=>new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v))
export default function EventTeam({data,event,onChange,readOnly=false}:{data:Dataset;event:DemoEvent;onChange:(d:Dataset)=>void;readOnly?:boolean}){
 const m=teamModel(data,event.id),editable=!readOnly&&canManageTeam(data,event)
 const [selected,setSelected]=useState(''),[pending,setPending]=useState<string|null>(null),[message,setMessage]=useState('')
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement|null>(null),fallback=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{const d=dialog.current;if(pending&&d&&!d.open)d.showModal();else if(!pending&&d?.open)d.close()},[pending])
 function apply(id:string,action:'assign'|'remove'){if(!editable)return;const r=changeAssignment(data,event,id,action);onChange(r.data);setMessage(r.message);setSelected('');setPending(null)}
 return <div className="ep-team">
 <p>Gestion des agents de contrôle · simulation locale.</p>
 <div className="ep-command-kpis">{[['Agents affectés',m.assigned.length],['Agents actifs affectés',m.activeCount],['Agents disponibles',m.available.length]].map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
 {!editable&&<p className="ep-command-warning">Consultation uniquement : aucune affectation modifiable.</p>}
 {editable&&<form className="ep-entry-simulator" onSubmit={e=>{e.preventDefault();apply(selected,'assign')}}><h3>Affecter un agent existant</h3>{!!m.available.length&&<label className="ep-team-select">Agent disponible<select aria-label="Agent disponible" required value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choisir un agent</option>{m.available.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>}<button className="ep-primary" disabled={!selected||!m.available.length} type="submit">Affecter à l’événement</button>{!m.available.length&&<p>Aucun agent actif disponible dans ce scénario.</p>}</form>}
 {message&&<p role="status" className="ep-action-message">{message}</p>}
 <h3 ref={fallback} tabIndex={-1}>Agents affectés</h3>{!m.assigned.length?<p className="cc-empty">Aucun agent affecté.</p>:<div className="ep-ticket-categories">{m.assigned.map(a=><article className="ep-ticket-category" key={a.id}><div className="ep-list-heading"><strong>{a.name}</strong><span className="cc-status-tag" data-status={a.active?'confirmed':'cancelled'}>{a.active?'Actif':'Inactif'}</span></div><p>{a.scans} scan{a.scans===1?"":"s"} · {a.refused} refus</p>{editable&&<button className="ep-secondary" type="button" onClick={e=>{trigger.current=e.currentTarget;setPending(a.id)}}>Retirer l’agent</button>}</article>)}</div>}
 {m.inactive.length>0&&<><h3>Agents indisponibles</h3><p>{m.inactive.map(a=>a.name).join(' · ')}</p></>}
 <h3>Historique des affectations</h3>{m.history.length===0?<p className="cc-empty">Aucun historique.</p>:<div className="ep-team-history">{[...m.history].sort((a,b)=>Date.parse(b.removedAt??b.assignedAt)-Date.parse(a.removedAt??a.assignedAt)).map((a,i)=><article key={a.agentId+'-'+i}><strong>{a.name}</strong><span>Affecté le {date(a.assignedAt)}</span><span>{a.removedAt?'Retiré le '+date(a.removedAt):'Affectation en cours'}</span><small>{data.scans.filter(s=>s.eventId===event.id&&s.agentId===a.agentId&&Date.parse(s.at)<=Date.parse(data.asOf)).length} scans dans l’événement (historique global)</small></article>)}</div>}
 <dialog ref={dialog} className="ep-confirm" aria-labelledby="ep-team-confirm" onCancel={e=>{e.preventDefault();setPending(null)}} onClose={()=>{if(trigger.current?.isConnected)trigger.current.focus();else fallback.current?.focus()}}>{pending&&<><h3 id="ep-team-confirm">Retirer {m.assigned.find(a=>a.id===pending)?.name} ?</h3><p>L’agent ne pourra plus effectuer de nouveaux scans simulés pour cet événement. Les entrées précédemment validées et le journal seront conservés.</p>{m.activeCount===1&&m.assigned.find(a=>a.id===pending)?.active&&<p className="ep-command-warning">Attention : aucun agent actif ne restera affecté.</p>}<div className="ep-action-bar"><button className="ep-secondary" autoFocus onClick={()=>setPending(null)}>Annuler</button><button className="ep-danger" onClick={()=>apply(pending,'remove')}>Confirmer le retrait</button></div></>}</dialog>
 </div>
}
