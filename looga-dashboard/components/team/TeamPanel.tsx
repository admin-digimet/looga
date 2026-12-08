'use client'
import {useEffect,useRef,type ReactNode} from 'react'
export default function TeamPanel({title,onClose,children,kind='panel'}:{title:string;onClose:()=>void;children:ReactNode;kind?:'panel'|'confirm'|'sheet'}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current,trigger=document.activeElement as HTMLElement|null;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close();trigger?.focus()}},[])
 return <dialog ref={ref} className={'tp-dialog tp-'+kind} aria-labelledby="tp-dialog-title" onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
  <div className="tp-dialog-body"><div className="tp-row"><h2 id="tp-dialog-title">{title}</h2><button type="button" className="tp-icon" aria-label="Fermer la fenêtre" onClick={onClose}>×</button></div>{children}</div>
 </dialog>
}
