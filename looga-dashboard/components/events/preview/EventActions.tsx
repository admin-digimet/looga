'use client'
import {useEffect,useRef,useState,useId} from 'react'
import type {Space} from '@/lib/events/command-model'
import {actionSpace} from '@/lib/events/action-routing'
import type {Lifecycle} from '@/lib/events/types'
import {eventActions,confirmationText,type Action} from '@/lib/events/actions'
export default function EventActions({state,title,reserved,onOpen}:{state:Lifecycle;title:string;reserved:number;onOpen?:(space?:Space)=>void}){
 const [menu,setMenu]=useState(false),[pending,setPending]=useState<Action|null>(null),[message,setMessage]=useState('')
 const dialog=useRef<HTMLDialogElement>(null),trigger=useRef<HTMLButtonElement>(null),root=useRef<HTMLDivElement>(null)
 const id=useId(),actions=eventActions[state]
 useEffect(()=>{const d=dialog.current;if(pending&&d&&!d.open)d.showModal();else if(!pending&&d?.open)d.close()},[pending])
 useEffect(()=>{if(!menu)return;const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setMenu(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[menu])
 function run(action:Action){setMenu(false);if(action.sensitive){setPending(action);return}const target=actionSpace(action.label);if(target&&onOpen){onOpen(target);return}setMessage(action.label+' — simulation uniquement.');trigger.current?.focus()}
 function dismiss(){setPending(null)}
 return <div className="ep-actions" ref={root} onKeyDown={e=>{if(e.key==='Escape'&&menu){setMenu(false);trigger.current?.focus()}}}>
 <div className="ep-action-bar"><button type="button" className="ep-primary" onClick={()=>onOpen?onOpen(actionSpace(actions.primary.label)):run(actions.primary)}>{actions.primary.label}</button><button ref={trigger} type="button" className="ep-more" aria-label={'Plus d’actions pour '+title} aria-expanded={menu} aria-controls={menu?id:undefined} onClick={()=>setMenu(v=>!v)}>⋯</button></div>
 {menu&&<><button type="button" className="ep-action-backdrop" aria-label="Fermer les actions" onClick={()=>{setMenu(false);trigger.current?.focus()}}/><div id={id} className="ep-action-menu" role="group" aria-label={'Actions pour '+title}><strong>{title}</strong>{actions.secondary.map(action=><button type="button" key={action.label} data-danger={Boolean(action.sensitive)} onClick={()=>run(action)}>{action.label}</button>)}<button type="button" onClick={()=>{setMenu(false);trigger.current?.focus()}}>Fermer</button></div></>}
 {message&&<p role="status" className="ep-action-message">{message}</p>}
 <dialog ref={dialog} className="ep-confirm" aria-labelledby={id+'-title'} onClose={()=>trigger.current?.focus()} onCancel={e=>{e.preventDefault();dismiss()}}>{pending&&<><h3 id={id+'-title'}>{pending.label} ?</h3><p>{title}</p><p>{confirmationText(pending,reserved)}</p><div className="ep-action-bar"><button type="button" className="ep-secondary" autoFocus onClick={dismiss}>Retour</button><button type="button" className="ep-danger" onClick={()=>{setMessage(pending.label+' — opération simulée, aucune donnée modifiée.');dismiss()}}>Confirmer la simulation</button></div></>}</dialog>
 </div>
}
