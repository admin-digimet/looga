'use client'
import type { DashboardPeriod } from '@/lib/dashboard/model'
import { PERIOD_OPTIONS, periodWindows } from '@/lib/dashboard/periods'
import { DashboardPanel } from './DashboardUI'

const fmt=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',year:'numeric',timeZone:'Africa/Abidjan'})
function rangeLabel(start:number,end:number){return fmt.format(new Date(start))+' – '+fmt.format(new Date(end-1))}
export default function DashboardPeriodFilter({period,asOf,onChange}:{period:DashboardPeriod;asOf:string;onChange:(p:DashboardPeriod)=>void}){
 const {current,previous}=periodWindows(period,asOf)
 return <DashboardPanel>
  <h2>Période d’analyse</h2>
  <div className="dash-period-controls" role="group" aria-label="Période d’analyse">
   {PERIOD_OPTIONS.map(p=><button key={p.id} type="button" className="dash-period-button" aria-pressed={period===p.id} onClick={()=>onChange(p.id)}>{p.label}</button>)}
  </div>
  <div className="dash-muted text-sm" aria-live="polite">
   <p>{period==='all'?'Historique complet disponible':rangeLabel(current.start,current.end)}</p>
   <p>{previous?'Comparaison : '+rangeLabel(previous.start,previous.end):'Aucune période de comparaison'}</p>
  </div>
 </DashboardPanel>
}
