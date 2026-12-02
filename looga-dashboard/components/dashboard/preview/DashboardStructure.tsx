import type { DashboardPeriod, DashboardSnapshot } from '@/lib/dashboard/model'
import { periodAnalysis } from '@/lib/dashboard/periods'
import DashboardPeriodFilter from './DashboardPeriodFilter'
import { useRef } from 'react'
import { FinanceCard, CommerceCards, SituationCards } from './DashboardKpiCards'
import { DashboardLayout } from './DashboardLayout'
import { DashboardPanel, DashboardButton } from './DashboardUI'

function Pending({ title, lot, detail }: { title: string; lot: string; detail?: string }) {
 return <DashboardPanel><p className="dash-eyebrow">{lot} · À intégrer</p><h2>{title}</h2><p className="dash-muted">{detail ?? 'Emplacement réservé au prochain développement.'}</p></DashboardPanel>
}

export default function DashboardStructure({ snapshot, period, onPeriodChange }: { snapshot: DashboardSnapshot; period: DashboardPeriod; onPeriodChange:(p:DashboardPeriod)=>void }) {
 const {current,changes,previous}=periodAnalysis(snapshot,period)
 const payoutDialog=useRef<HTMLDialogElement>(null)
 const eventsRef=useRef<HTMLDivElement>(null)
 const compare=previous!==null
 return <><DashboardLayout slots={{
  alertSummary: <div className="dash-notice" data-tone="info">Emplacement du résumé des alertes · D11</div>,
  period: <DashboardPeriodFilter period={period} asOf={snapshot.asOf} onChange={onPeriodChange}/>,
  finance: <FinanceCard current={current} changes={changes} compare={compare}/>,
  commerce: <CommerceCards current={current} changes={changes} compare={compare}/>,
  balance: <SituationCards current={current} onEvents={()=>{eventsRef.current?.scrollIntoView({block:'start'});eventsRef.current?.focus({preventScroll:true})}} onPayout={()=>payoutDialog.current?.showModal()}/>,
  events: <div ref={eventsRef} tabIndex={-1}><DashboardPanel><p className="dash-eyebrow">D09 · À intégrer</p><h2>Mes prochains événements</h2><p className="dash-muted">Liste détaillée à intégrer en D09 · {current.upcoming} événement(s).</p></DashboardPanel></div>,
  chart: <DashboardPanel><p className="dash-eyebrow">D08 · À intégrer</p><h2>Performance des ventes</h2><div className="dash-chart-space"><p className="dash-muted">Emplacement du graphique dynamique</p></div></DashboardPanel>,
  alerts: <Pending title="Actions prioritaires" lot="D11"/>,
  actions: <Pending title="Actions rapides" lot="D12"/>,
  activity: <Pending title="Activité récente" lot="D10" detail="Fil chronologique et filtres à intégrer."/>
 }}/><dialog ref={payoutDialog} className="dash-header-dialog" aria-labelledby="dash-payout-title"><div className="dash-stack"><h2 id="dash-payout-title">Reversement · démonstration</h2><p>Cette action sera connectée au parcours de reversement après intégration serveur. Aucun retrait réel ni demande ne sont effectués.</p><DashboardButton onClick={()=>payoutDialog.current?.close()}>Fermer</DashboardButton></div></dialog></>
}
