'use client'
import { useRef } from 'react'
import type { DashboardSnapshot } from '@/lib/dashboard/model'
import { DashboardButton } from './DashboardUI'

type Props = {
 snapshot: DashboardSnapshot
 onCreate: () => void
}

export default function DashboardHeader({ snapshot, onCreate }: Props) {
 const notifications = useRef<HTMLDialogElement>(null)
 const name = snapshot.organizer.name.trim() || 'Mon organisation'
 const initials = name.replace(/\s*\(démo\)\s*$/i, '').split(/\s+/).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0]?.toLocaleUpperCase('fr-FR')).join('') || 'MO'
 const date = new Date(snapshot.asOf)
 const validDate = Number.isFinite(date.getTime())
 const dateLabel = validDate ? new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Abidjan'}).format(date) : 'Date indisponible'
 return <header className="dash-header">
  <div className="dash-header-copy">
   <p className="dash-muted dash-header-date">{validDate?<time dateTime={snapshot.asOf}>{dateLabel}</time>:dateLabel}</p>
   <h1>Bonjour, {name}.</h1>
   <p className="dash-muted">Voici ce qui se passe dans ton organisation.</p>
  </div>
  <div className="dash-header-tools">
   <button type="button" className="dash-header-icon" aria-label="Ouvrir les notifications" aria-haspopup="dialog" onClick={()=>notifications.current?.showModal()}>
    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
   </button>
   <span className="dash-header-avatar" aria-label={'Organisation : '+name} title={name}>{initials}</span>
   <DashboardButton className="dash-header-create" onClick={onCreate}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>Créer un événement
   </DashboardButton>
  </div>
  <dialog ref={notifications} className="dash-header-dialog" aria-labelledby="dash-notifications-title">
   <div className="dash-stack">
    <div className="dash-header-dialog-title"><h2 id="dash-notifications-title">Notifications</h2><DashboardButton variant="secondary" onClick={()=>notifications.current?.close()} aria-label="Fermer les notifications">Fermer</DashboardButton></div>
    <p className="dash-muted">Le centre d’alertes sera intégré en D11. Aucun nombre de notifications réel ou simulé n’est affiché à ce stade.</p>
   </div>
  </dialog>
 </header>
}
