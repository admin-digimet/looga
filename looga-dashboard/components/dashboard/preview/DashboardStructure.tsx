import type { DashboardSnapshot } from '@/lib/dashboard/model'
import { DashboardLayout } from './DashboardLayout'
import { DashboardPanel } from './DashboardUI'

function Pending({ title, lot, detail }: { title: string; lot: string; detail?: string }) {
 return <DashboardPanel><p className="dash-eyebrow">{lot} · À intégrer</p><h2>{title}</h2><p className="dash-muted">{detail ?? 'Emplacement réservé au prochain développement.'}</p></DashboardPanel>
}

export default function DashboardStructure({ snapshot }: { snapshot: DashboardSnapshot }) {
 return <DashboardLayout slots={{
  alertSummary: <div className="dash-notice" data-tone="info">Emplacement du résumé des alertes · D11</div>,
  period: <Pending title="Période d’analyse" lot="D06" detail="7 jours · 30 jours · 90 jours · Année · Tout — filtre non actif à ce stade."/>,
  finance: <DashboardPanel tone="dark"><p className="dash-muted">D07 · Performance financière</p><h2>Revenus nets</h2><p className="dash-number">— FCFA</p><p className="dash-muted">Chiffre d’affaires : — FCFA</p><p className="dash-muted">Calculs métier prévus en D05.</p></DashboardPanel>,
  commerce: <div className="dash-commercial-grid"><Pending title="Billets vendus" lot="D07"/><Pending title="Taux de remplissage" lot="D07"/></div>,
  balance: <Pending title="Solde disponible" lot="D07" detail="Situation actuelle · calcul et rapprochement à intégrer."/>,
  events: <DashboardPanel><p className="dash-eyebrow">D09 · À intégrer</p><h2>Mes prochains événements</h2><p className="dash-muted">{snapshot.events.length} enregistrement(s) dans le scénario, sans filtrage métier à ce stade.</p></DashboardPanel>,
  chart: <DashboardPanel><p className="dash-eyebrow">D08 · À intégrer</p><h2>Performance des ventes</h2><div className="dash-chart-space"><p className="dash-muted">Emplacement du graphique dynamique</p></div></DashboardPanel>,
  alerts: <Pending title="Actions prioritaires" lot="D11"/>,
  actions: <Pending title="Actions rapides" lot="D12"/>,
  activity: <Pending title="Activité récente" lot="D10" detail="Fil chronologique et filtres à intégrer."/>
 }}/>
}
