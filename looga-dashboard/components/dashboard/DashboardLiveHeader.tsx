'use client'
import {Bell} from '@/components/notifications/Inbox'
import Link from 'next/link'
import {useEffect,useRef,useState} from 'react'
import {accountInitials} from '@/lib/dashboard/account'
export type LiveAlert={id:string;title:string;detail:string;href:string;action:string;priority:'warning'|'suggestion'}
export default function DashboardLiveHeader({name,avatarUrl,organizationName,asOf,alerts,coverageComplete}:{name:string;avatarUrl:string|null;organizationName:string;asOf:string;alerts:LiveAlert[];coverageComplete:boolean}){
 const dialog=useRef<HTMLDialogElement>(null),bell=useRef<HTMLButtonElement>(null)
 const [failedAvatar,setFailedAvatar]=useState<string|null>(null)
 const imageRef=useRef<HTMLImageElement>(null)
 useEffect(()=>{const image=imageRef.current;if(avatarUrl&&image?.complete&&image.naturalWidth===0)setFailedAvatar(avatarUrl)},[avatarUrl])
 const initials=accountInitials(name)
 const alertLabel=alerts.length===1?'1 alerte détectée':alerts.length+' alertes détectées'
 const date=new Date(asOf)
 return <header className="dash-fintech-header">
 <div className="dash-fintech-brandrow"><span className="dash-fintech-brand">LOOGA PRO</span><time className="dash-fintech-date" dateTime={asOf}>{new Intl.DateTimeFormat('fr-FR',{weekday:'short',day:'numeric',month:'short',timeZone:'Africa/Abidjan'}).format(date)}</time></div>
 <div className="dash-fintech-identity"><Link href="/account" className="dash-fintech-avatar" aria-label={avatarUrl&&failedAvatar!==avatarUrl?"Mon compte":initials+" — Mon compte"} prefetch={false}>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 {avatarUrl&&failedAvatar!==avatarUrl?<img ref={imageRef} src={avatarUrl} alt="" onError={()=>setFailedAvatar(avatarUrl)}/>:initials}</Link><div className="dash-fintech-copy"><p>Bonjour <span aria-hidden="true">👋</span></p><h1><Link className="dash-personal-name" href="/account" prefetch={false}>{name||'Mon compte'}</Link></h1><Link className="dash-organization-link" href="/settings" prefetch={false} aria-label={(organizationName||"Mon organisation")+" — Paramètres de l’organisation"}>{organizationName||'Mon organisation'} <span aria-hidden="true">›</span></Link></div>{process.env.NEXT_PUBLIC_SUPABASE_URL==='https://qkmfnrwqjmecpkgbjfjk.supabase.co'?<Bell/>:<button ref={bell} id="dash-notifications-trigger" className="dash-header-icon dash-fintech-bell" type="button" aria-label={alertLabel+" — Ouvrir les notifications"} aria-haspopup="dialog" onClick={()=>dialog.current?.showModal()}><svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>{alerts.length>0&&<span className="dash-bell-count" aria-hidden="true">{alerts.length}</span>}<span className="dash-sr-only">{alertLabel}</span></button>}</div>
 <dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-live-notifications" onClose={()=>bell.current?.focus()} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}><div className="dash-stack"><div className="dash-header-dialog-title"><h2 id="dash-live-notifications">Notifications</h2><button className="dash-button" data-variant="secondary" type="button" onClick={()=>dialog.current?.close()}>Fermer</button></div>{alerts.length===0?<div className="dash-muted">{coverageComplete?<><strong>Vous êtes à jour !</strong><p>On vous tient au courant dès qu’il y a du nouveau.</p></>:'Vérification incomplète'}</div>:<div className="dash-alert-list">{alerts.map(a=><article key={a.id} className="dash-alert-item" data-priority={a.priority}><span className="dash-alert-level">{a.priority==='warning'?'Attention':'Suggestion'}</span><strong>{a.title}</strong><p>{a.detail}</p><Link prefetch={false} className="dash-button" data-variant="ghost" href={a.href} onClick={()=>dialog.current?.close()}>{a.action}</Link></article>)}</div>}{!coverageComplete&&<p className="dash-muted">Certaines données de billetterie sont indisponibles.</p>}</div></dialog>
 </header>
}
