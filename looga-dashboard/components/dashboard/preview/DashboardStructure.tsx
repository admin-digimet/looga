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
import { FinanceCard, SituationCards } from './DashboardKpiCards'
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
 const urgentCount=alerts.filter(a=>a.priority==='urgent').length
 return <><DashboardLayout slots={{
  alertSummary: <div className="dash-overview-heading"><h2 className="dash-overview-title">Vue d’ensemble</h2>{alerts.length>0&&<DashboardButton variant="ghost" className="dash-alert-summary" onClick={()=>{alertsRef.current?.scrollIntoView({block:'start'});alertsRef.current?.focus({preventScroll:true})}}><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg><span>{alerts.length} {alerts.length===1?'alerte':'alertes'}{urgentCount>0?' · '+urgentCount+(urgentCount===1?' urgente':' urgentes'):''}</span></DashboardButton>}</div>,
  period: <DashboardPeriodFilter period={period} asOf={snapshot.asOf} onChange={onPeriodChange}/>,
  finance: <FinanceCard current={current} changes={changes} compare={compare}/>,
  balance: <SituationCards current={current} onEvents={()=>{eventsRef.current?.scrollIntoView({block:'start'});eventsRef.current?.focus({preventScroll:true})}} onPayout={()=>payoutDialog.current?.showModal()}/>,
  events: <div ref={eventsRef} tabIndex={-1}><DashboardUpcoming snapshot={snapshot} onCreate={onCreate}/></div>,
  chart: <div ref={chartRef} tabIndex={-1}><DashboardPerformanceChart snapshot={snapshot} period={period}/></div>,
  alerts: alerts.length?<div ref={alertsRef} tabIndex={-1}><DashboardAlerts alerts={alerts}/></div>:null,
  actions: hasActions?<DashboardContextActions snapshot={snapshot} alerts={alerts} onSales={()=>{chartRef.current?.scrollIntoView({block:'start'});chartRef.current?.focus({preventScroll:true})}} onPayout={()=>payoutDialog.current?.showModal()}/>:null,
  activity: <DashboardActivityFeed snapshot={snapshot}/>
 }}/><dialog ref={payoutDialog} className="dash-header-dialog" aria-labelledby="dash-payout-title"><div className="dash-stack"><h2 id="dash-payout-title">Reversement · démonstration</h2><p>Tu peux consulter un aperçu du reversement. Aucune demande réelle n’est envoyée.</p><DashboardButton onClick={()=>payoutDialog.current?.close()}>Fermer</DashboardButton></div></dialog></>
}
