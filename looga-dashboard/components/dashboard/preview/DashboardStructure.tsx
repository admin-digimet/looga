import type { DashboardPeriod, DashboardSnapshot } from '@/lib/dashboard/model'
import { periodAnalysis } from '@/lib/dashboard/periods'
import DashboardPeriodFilter from './DashboardPeriodFilter'
import { DashboardLayout } from './DashboardLayout'
import { DashboardPanel } from './DashboardUI'

function Pending({ title, lot, detail }: { title: string; lot: string; detail?: string }) {
 return <DashboardPanel><p className="dash-eyebrow">{lot} · À intégrer</p><h2>{title}</h2><p className="dash-muted">{detail ?? 'Emplacement réservé au prochain développement.'}</p></DashboardPanel>
}

export default function DashboardStructure({ snapshot, period, onPeriodChange }: { snapshot: DashboardSnapshot; period: DashboardPeriod; onPeriodChange:(p:DashboardPeriod)=>void }) {
 const {current,changes}=periodAnalysis(snapshot,period)
 const money=(n:number)=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA'
 const pct=(n:number|null)=>n===null?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(n)+' %'
 const trend=(n:number|null)=>n===null?<span className="dash-muted">Comparaison indisponible</span>:<span className="dash-trend" data-direction={n>0?'up':n<0?'down':'flat'}>{n>0?'+':''}{pct(n)}</span>
 return <DashboardLayout slots={{
  alertSummary: <div className="dash-notice" data-tone="info">Emplacement du résumé des alertes · D11</div>,
  period: <DashboardPeriodFilter period={period} asOf={snapshot.asOf} onChange={onPeriodChange}/>,
  finance: <DashboardPanel tone="dark"><p className="dash-muted">D07 · Performance financière</p><h2>Revenus nets</h2><p className="dash-number">{money(current.net)}</p>{trend(changes.net)}<p className="dash-muted">Chiffre d’affaires : {money(current.gross)}</p>{trend(changes.gross)}</DashboardPanel>,
  commerce: <div className="dash-commercial-grid"><DashboardPanel><h2>Billets vendus</h2><p className="dash-number">{current.paidTickets}</p>{trend(changes.paidTickets)}</DashboardPanel><DashboardPanel><h2>Taux de remplissage</h2><p className="dash-number">{pct(current.fillRate)}</p>{trend(changes.fillRate)}<p className="dash-muted">{current.reserved} / {current.capacity} places{current.excludedCapacityEvents?' · capacité partielle':''}</p></DashboardPanel></div>,
  balance: <DashboardPanel><h2>Solde disponible</h2><p className="dash-number">{current.available===null?'—':money(current.available)}</p><p className="dash-muted">Situation actuelle · hors filtre</p></DashboardPanel>,
  events: <DashboardPanel><p className="dash-eyebrow">D09 · À intégrer</p><h2>Mes prochains événements</h2><p className="dash-muted">{current.upcoming} événement(s) à venir · hors filtre.</p></DashboardPanel>,
  chart: <DashboardPanel><p className="dash-eyebrow">D08 · À intégrer</p><h2>Performance des ventes</h2><div className="dash-chart-space"><p className="dash-muted">Emplacement du graphique dynamique</p></div></DashboardPanel>,
  alerts: <Pending title="Actions prioritaires" lot="D11"/>,
  actions: <Pending title="Actions rapides" lot="D12"/>,
  activity: <Pending title="Activité récente" lot="D10" detail="Fil chronologique et filtres à intégrer."/>
 }}/>
}
