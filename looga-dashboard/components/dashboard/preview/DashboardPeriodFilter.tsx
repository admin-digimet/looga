'use client'
import { useId, useState } from 'react'
import type { DashboardPeriod } from '@/lib/dashboard/model'
import { PERIOD_OPTIONS, periodWindows } from '@/lib/dashboard/periods'

const fmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'})
const shortLabels: Record<DashboardPeriod,string>={'7d':'7J','30d':'30J','90d':'90J',year:'Année',all:'Tout'}
function rangeLabel(start:number,end:number){return fmt.formatRange(new Date(start),new Date(end-1))}
export default function DashboardPeriodFilter({period,asOf,onChange}:{period:DashboardPeriod;asOf:string;onChange:(p:DashboardPeriod)=>void}){
 const [expanded,setExpanded]=useState(false)
 const infoId=useId()
 const {current,previous}=periodWindows(period,asOf)
 return <section className="dash-period-filter" aria-label="Période d’analyse">
  <div className="dash-period-controls dash-period-segmented" role="group" aria-label="Choisir la période">
   {PERIOD_OPTIONS.map(p=><button key={p.id} type="button" className="dash-period-button" aria-label={p.label} aria-pressed={period===p.id} onClick={()=>onChange(p.id)}>{shortLabels[p.id]}</button>)}
  </div>
  <div className="dash-period-caption">
   <p className="dash-muted" aria-live="polite" aria-atomic="true">{period==='all'?'Depuis le début':rangeLabel(current.start,current.end)}</p>
   <button type="button" className="dash-period-info" aria-label="Informations sur la période et la comparaison" aria-expanded={expanded} aria-controls={infoId} onClick={()=>setExpanded(v=>!v)}>
    <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg>
   </button>
  </div>
  <div id={infoId} hidden={!expanded} className="dash-period-details">
   <p><strong>Comparaison</strong></p>
   <p className="dash-muted" aria-live="polite">{previous?rangeLabel(previous.start,previous.end):'Aucune période de comparaison'}</p>
   <p className="dash-muted">Le solde disponible et les événements à venir restent indépendants du filtre.</p>
  </div>
 </section>
}
