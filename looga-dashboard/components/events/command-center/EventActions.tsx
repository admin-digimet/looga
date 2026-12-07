'use client'
import {useEffect,useRef,useState,useId} from 'react'
import type {Space} from '@/lib/events/command-model'
import {actionSpace} from '@/lib/events/action-routing'
import type {Lifecycle} from '@/lib/events/types'
import {headerPrimary,headerSecondaryTarget,type Space as HybridSpace,type AccessSpace} from '@/lib/events/command-center/navigation'
import {eventActions,confirmationText,type Action} from '@/lib/events/actions'
type HybridNavigation=(space:HybridSpace,access?:AccessSpace)=>void
export default function EventActions({state,title,reserved,onOpen,hybridNavigate}:{state:Lifecycle;title:string;reserved:number;onOpen?:(space?:Space)=>void;hybridNavigate?:HybridNavigation}){
 const [menu,setMenu]=useState(false),[pending,setPending]=useState<Action|null>(null),[message,setMessage]=useState('')
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),root=useRef<HTMLDivElement>(null)
 const id=useId(),actions=eventActions[state]
 useEffect(()=>{const d=dialog.current;if(pending&&d&&!d.open)d.showModal();else if(!pending&&d?.open)d.close()},[pending])
 useEffect(()=>{if(!menu)return;const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setMenu(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[menu])
 function run(action:Action){setMenu(false);if(action.sensitive){setPending(action);return}const target=actionSpace(action.label);if(target&&onOpen){onOpen(target);return}setMessage(action.label+' — simulation uniquement.');trigger.current?.focus()}
 function dismiss(){setPending(null)}
 // RC02: same E14 registry, disclosure state and outside-click handling.
 // In hybrid preview only explicitly allowlisted navigation can run.
 if(hybridNavigate){
  const primary=headerPrimary[state]
  const enabled=actions.secondary.filter(a=>!a.sensitive&&headerSecondaryTarget(state,a.label)),disabled=actions.secondary.filter(a=>a.sensitive||!headerSecondaryTarget(state,a.label))
  return <div className="cc-header-actions" ref={root}>
   <button type="button" className="cc-primary-action" onClick={()=>{setMenu(false);hybridNavigate(primary.space,primary.space==='access'?'entries':undefined)}}>{primary.label}</button>
   <div className="cc-action-root" onKeyDown={e=>{if(e.key==='Escape'&&menu){e.preventDefault();setMenu(false);trigger.current?.focus()}}}>
    <button type="button" className="cc-more-action" ref={trigger} aria-expanded={menu} aria-controls="cc-secondary-actions" onClick={()=>setMenu(v=>!v)}>Plus d’actions <span aria-hidden="true">⌄</span></button>
    <div className="cc-action-popover" id="cc-secondary-actions" hidden={!menu} role="group" aria-label="Actions secondaires">
     {enabled.length>0&&<p className="cc-action-group">Navigation</p>}
     {[...enabled,...disabled].map((action,index)=>{
      const target=action.sensitive?null:headerSecondaryTarget(state,action.label)
      return <div className="cc-action-item" key={action.label}>{index===enabled.length&&<p className="cc-action-group">Opérations non disponibles</p>}<button type="button" disabled={!target} onClick={()=>{if(target){setMenu(false);hybridNavigate(target.space,target.access)}}}>{target&&action.label==='Prévisualiser'?'Informations et aperçu':action.label}{!target&&<small> · Non disponible</small>}</button></div>
     })}
     <p>Navigation locale uniquement. Modification, export, partage et opérations sensibles réservés à l’intégration réelle.</p>
     <button type="button" onClick={()=>{setMenu(false);trigger.current?.focus()}}>Fermer</button>
    </div>
   </div>
  </div>
 }
 return <div className="ep-actions" ref={root} onKeyDown={e=>{if(e.key==='Escape'&&menu){setMenu(false);trigger.current?.focus()}}}>
 <div className="ep-action-bar"><button type="button" className="ep-primary" onClick={()=>onOpen?onOpen(actionSpace(actions.primary.label)):run(actions.primary)}>{actions.primary.label}</button><button ref={trigger} type="button" className="ep-more" aria-label={'Plus d’actions pour '+title} aria-expanded={menu} aria-controls={menu?id:undefined} onClick={()=>setMenu(v=>!v)}>⋯</button></div>
 {menu&&<><button type="button" className="ep-action-backdrop" aria-label="Fermer les actions" onClick={()=>{setMenu(false);trigger.current?.focus()}}/><div id={id} className="ep-action-menu" role="group" aria-label={'Actions pour '+title}><strong>{title}</strong>{actions.secondary.map(action=><button type="button" key={action.label} data-danger={Boolean(action.sensitive)} onClick={()=>run(action)}>{action.label}</button>)}<button type="button" onClick={()=>{setMenu(false);trigger.current?.focus()}}>Fermer</button></div></>}
 {message&&<p role="status" className="ep-action-message">{message}</p>}
 <dialog ref={dialog} className="ep-confirm" aria-labelledby={id+'-title'} onClose={()=>trigger.current?.focus()} onCancel={e=>{e.preventDefault();dismiss()}}>{pending&&<><h3 id={id+'-title'}>{pending.label} ?</h3><p>{title}</p><p>{confirmationText(pending,reserved)}</p><div className="ep-action-bar"><button type="button" className="ep-secondary" autoFocus onClick={dismiss}>Retour</button><button type="button" className="ep-danger" onClick={()=>{setMessage(pending.label+' — opération simulée, aucune donnée modifiée.');dismiss()}}>Confirmer la simulation</button></div></>}</dialog>
 </div>
}
