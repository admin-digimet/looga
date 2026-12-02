import type { DashboardPeriod, DashboardSnapshot } from '@/lib/dashboard/model'
import type { DashboardAlert } from '@/lib/dashboard/alerts'
import { contextualActions } from '@/lib/dashboard/actions'
import DashboardContextActions from './DashboardContextActions'
import { DashboardAlerts } from './DashboardAlerts'
import { periodAnalysis } from '@/lib/dashboard/periods'
import DashboardActivityFeed from './DashboardActivityFeed'
import DashboardUpcoming from './DashboardUpcoming'
import DashboardPerformanceChart from './DashboardPerformanceChart'
import DashboardPeriodFilter from './DashboardPeriodFilter'
import { useRef } from 'react'
import { FinanceCard, CommerceCards, SituationCards } from './DashboardKpiCards'
import { DashboardLayout } from './DashboardLayout'
import { DashboardButton } from './DashboardUI'

export default function DashboardStructure({ snapshot, period, onPeriodChange, onCreate, alerts }: { snapshot: DashboardSnapshot; period: DashboardPeriod; onPeriodChange:(p:DashboardPeriod)=>void; onCreate:()=>void; alerts:readonly DashboardAlert[] }) {
 const {current,changes,previous}=periodAnalysis(snapshot,period)
 const payoutDialog=useRef<HTMLDialogElement>(null)
 const eventsRef=useRef<HTMLDivElement>(null)
 const alertsRef=useRef<HTMLDivElement>(null)
 const chartRef=useRef<HTMLDivElement>(null)
 const hasActions=contextualActions(snapshot,alerts).length>0
 const compare=previous!==null
 return <><DashboardLayout slots={{
  alertSummary: alerts.length?<DashboardButton variant="secondary" className="dash-alert-summary" onClick={()=>{alertsRef.current?.scrollIntoView({block:'start'});alertsRef.current?.focus({preventScroll:true})}}>{alerts.length} alerte(s) active(s) · {alerts.filter(a=>a.priority==='urgent').length} urgente(s) →</DashboardButton>:null,
  period: <DashboardPeriodFilter period={period} asOf={snapshot.asOf} onChange={onPeriodChange}/>,
  finance: <FinanceCard current={current} changes={changes} compare={compare}/>,
  commerce: <CommerceCards current={current} changes={changes} compare={compare}/>,
  balance: <SituationCards current={current} onEvents={()=>{eventsRef.current?.scrollIntoView({block:'start'});eventsRef.current?.focus({preventScroll:true})}} onPayout={()=>payoutDialog.current?.showModal()}/>,
  events: <div ref={eventsRef} tabIndex={-1}><DashboardUpcoming snapshot={snapshot} onCreate={onCreate}/></div>,
  chart: <div ref={chartRef} tabIndex={-1}><DashboardPerformanceChart snapshot={snapshot} period={period}/></div>,
  alerts: alerts.length?<div ref={alertsRef} tabIndex={-1}><DashboardAlerts alerts={alerts}/></div>:null,
  actions: hasActions?<DashboardContextActions snapshot={snapshot} alerts={alerts} onSales={()=>{chartRef.current?.scrollIntoView({block:'start'});chartRef.current?.focus({preventScroll:true})}} onPayout={()=>payoutDialog.current?.showModal()}/>:null,
  activity: <DashboardActivityFeed snapshot={snapshot}/>
 }}/><dialog ref={payoutDialog} className="dash-header-dialog" aria-labelledby="dash-payout-title"><div className="dash-stack"><h2 id="dash-payout-title">Reversement · démonstration</h2><p>Cette action sera connectée au parcours de reversement après intégration serveur. Aucun retrait réel ni demande ne sont effectués.</p><DashboardButton onClick={()=>payoutDialog.current?.close()}>Fermer</DashboardButton></div></dialog></>
}
