'use client'
import { useRef,useState } from 'react'
import Link from 'next/link'
import type { DashboardSnapshot } from '@/lib/dashboard/model'
import type { DashboardAlert } from '@/lib/dashboard/alerts'
import { AlertList } from './DashboardAlerts'
import { alertCopy } from './DashboardEditorial'
import { DashboardButton } from './DashboardUI'

type Props = { snapshot: DashboardSnapshot; alerts: readonly DashboardAlert[] }

export default function DashboardHeader({ snapshot, alerts }: Props) {
 const [selected,setSelected]=useState<DashboardAlert|null>(null)
 const notifications=useRef<HTMLDialogElement>(null)
 const profile=useRef<HTMLDialogElement>(null)
 const bellButton=useRef<HTMLButtonElement>(null)
 const profileButton=useRef<HTMLButtonElement>(null)
 const name=snapshot.organizer.name.trim().replace(/\s*\(démo\)\s*$/i,'').trim() || 'Mon organisation'
 const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]?.toLocaleUpperCase('fr-FR')).join('') || 'MO'
 const date=new Date(snapshot.asOf)
 const validDate=Number.isFinite(date.getTime())
 const dateLabel=validDate?new Intl.DateTimeFormat('fr-FR',{weekday:'short',day:'numeric',month:'short',timeZone:'Africa/Abidjan'}).format(date):'Date indisponible'
 return <header className="dash-fintech-header">
  <div className="dash-fintech-brandrow">
   <span className="dash-fintech-brand">LOOGA PRO</span>
   <span className="dash-fintech-date">{validDate?<time dateTime={snapshot.asOf}>{dateLabel}</time>:dateLabel}</span>
  </div>
  <div className="dash-fintech-identity">
   <button ref={profileButton} type="button" className="dash-fintech-avatar" aria-label={'Mon organisation : '+name} aria-haspopup="dialog" onClick={()=>profile.current?.showModal()}>{initials}</button>
   <div className="dash-fintech-copy"><p>Bonjour <span aria-hidden="true">👋</span></p><h1>{name}</h1></div>
   <button ref={bellButton} type="button" className="dash-header-icon dash-fintech-bell" aria-label={alerts.length?'Notifications : '+alerts.length+(alerts.length===1?' alerte active':' alertes actives'):'Ouvrir les notifications'} aria-haspopup="dialog" onClick={()=>{setSelected(null);notifications.current?.showModal()}}>
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
    {alerts.length>0&&<span className="dash-bell-count" aria-hidden="true">{alerts.length}</span>}
   </button>
  </div>
  <dialog ref={profile} className="dash-header-dialog" aria-labelledby="dash-profile-title" onClose={()=>profileButton.current?.focus()} onClick={e=>{if(e.target===e.currentTarget)profile.current?.close()}}>
   <div className="dash-stack">
    <div className="dash-header-dialog-title"><h2 id="dash-profile-title">Mon organisation</h2><DashboardButton variant="secondary" onClick={()=>profile.current?.close()}>Fermer</DashboardButton></div>
    <strong>{name}</strong><p className="dash-muted">Compte de démonstration · données fictives.</p>
    <Link href="/settings" className="dash-button" data-variant="secondary" onClick={()=>profile.current?.close()}>Paramètres du compte</Link>
   </div>
  </dialog>
  <dialog ref={notifications} className="dash-header-dialog" aria-labelledby="dash-notifications-title" onClose={()=>bellButton.current?.focus()} onClick={e=>{if(e.target===e.currentTarget)notifications.current?.close()}}>
   <div className="dash-stack">
    <div className="dash-header-dialog-title"><h2 id="dash-notifications-title">Notifications</h2><DashboardButton variant="secondary" onClick={()=>notifications.current?.close()} aria-label="Fermer les notifications">Fermer</DashboardButton></div>
    {selected?<><h3>{alertCopy(selected).action}</h3><p>{alertCopy(selected).detail}</p><p className="dash-muted">Action de démonstration uniquement.</p><DashboardButton variant="secondary" onClick={()=>setSelected(null)}>Retour aux alertes</DashboardButton></>:alerts.length?<AlertList alerts={alerts} onAction={setSelected}/>:<p className="dash-muted">Tout est à jour. Aucune alerte active.</p>}
   </div>
  </dialog>
 </header>
}
