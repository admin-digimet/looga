'use client'
import { useState } from 'react'
import WalletAlerts from './WalletAlerts'
import type { WalletDataState } from '../../lib/wallet/types'
import { presentOverview, distributionShares } from '../../lib/wallet/overview'
import type { Overview, Period } from '../../lib/wallet/overview'
import { formatXof, formatWalletDate } from '../../lib/wallet/formatters'

const labels = ['Revenus cumulés','Reversements effectués','Fonds réservés','Solde disponible']
const sliceLabels = ['Solde disponible','Reversements effectués','Fonds réservés']
const colors = ['#ff5c1a','#343434','#d8d2ca']
const statuses = {pending:'En attente',approved:'Approuvé',paid:'Effectué',rejected:'Rejeté'} as const
const blockMessage = (state: string) => state === 'restricted' ? 'Accès restreint.' : state === 'inconsistent' ? 'Données financières incohérentes.' : 'Informations indisponibles.'

function WalletKpis({ balance }: { balance: Overview['balance'] }) {
  const values = balance.state === 'ready' ? [balance.value.grossRevenue,balance.value.grossWithdrawn,balance.value.grossReserved,balance.value.grossAvailable] : [null,null,null,null]
  return <dl className="wallet-kpis" data-testid="wallet-kpis" data-state={balance.state}>
    {labels.map((label,i)=><div className="wallet-analysis-panel wallet-kpi" key={label}><dt>{label}</dt><dd>{formatXof(values[i])}</dd></div>)}
  </dl>
}
function WalletDistribution({ balance }: { balance: Overview['balance'] }) {
  const v = balance.state === 'ready' ? balance.value : null
  const shares = v ? distributionShares(v) : null
  return <section className="wallet-analysis-panel" aria-labelledby="wallet-distribution-title" data-testid="wallet-distribution">
    <h3 id="wallet-distribution-title">Répartition des fonds</h3>
    {v && shares ? <>
      <svg className="wallet-analysis-ring" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
        {shares.map((pct,i)=>pct>0?<circle key={i} cx="60" cy="60" r="45" fill="none" stroke={colors[i]} strokeWidth="17" pathLength="100" strokeDasharray={pct+' '+(100-pct)} strokeDashoffset={-shares.slice(0,i).reduce((a,b)=>a+b,0)} transform="rotate(-90 60 60)"/>:null)}
      </svg>
      <p className="wallet-analysis-total">Revenus bruts : {formatXof(v.grossRevenue)}</p>
      <dl className="wallet-analysis-list">
        {[v.grossAvailable,v.grossWithdrawn,v.grossReserved].map((amount,i)=><div key={i}>
          <dt><span className={'wallet-distribution-key wallet-distribution-key-'+i} aria-hidden="true"/>{sliceLabels[i]}</dt>
          <dd>{formatXof(amount)} · {shares[i].toLocaleString('fr-FR',{maximumFractionDigits:1})} %</dd>
        </div>)}
      </dl>
    </> : <p>{v ? 'Aucun fonds à répartir.' : blockMessage(balance.state)}</p>}
  </section>
}
function WalletPayoutChart({ chart, period, onPeriod }: { chart: Overview['chart']; period: Period; onPeriod: (period: Period)=>void }) {
  const months = chart.state === 'ready' ? chart.value.months : []
  const max = Math.max(1,...months.map(m=>m.amount))
  return <section className="wallet-analysis-panel" aria-labelledby="wallet-chart-title" data-testid="wallet-payout-chart" data-state={chart.state}>
    <h3 id="wallet-chart-title">Évolution des demandes de reversement</h3>
    <p>Montants bruts par mois de création, tous statuts confondus.</p>
    {(chart.state === 'ready' || chart.state === 'empty') && <div className="wallet-period" role="group" aria-label="Période des demandes">
      {([3,6] as const).map(n=><button type="button" key={n} aria-pressed={period===n} onClick={()=>onPeriod(n)}>{n} mois</button>)}
    </div>}
    {chart.state === 'ready' ? <>
      <p className="wallet-analysis-total" data-testid="wallet-chart-total">{formatXof(chart.value.total)}</p>
      <svg className="wallet-analysis-bars" viewBox="0 0 300 145" aria-hidden="true" focusable="false">
        <line x1="0" y1="120" x2="300" y2="120" stroke="#d8d2ca"/>
        {months.map((m,i)=><g key={m.month}><rect x={(i+.2)*300/months.length} y={120-m.amount/max*110} width={.6*300/months.length} height={m.amount/max*110} fill="#ff5c1a" rx="2"/><text x={(i+.5)*300/months.length} y="138" textAnchor="middle" fill="#57534e" fontSize="10">{m.month.slice(5)}/{m.month.slice(2,4)}</text></g>)}
      </svg>
      <dl className="wallet-analysis-list">{months.map(m=><div key={m.month}><dt>{m.month.slice(5)}/{m.month.slice(0,4)}</dt><dd>{formatXof(m.amount)}</dd></div>)}</dl>
      <p>Demandes présentes dans les données fournies. Les mois non documentés ne sont pas assimilés à zéro.</p>
    </> : <p>{chart.state === 'empty' ? 'Aucune demande fournie pour cette période.' : blockMessage(chart.state)}</p>}
  </section>
}
function WalletRecentActivity({ recent }: { recent: Overview['recent'] }) {
  return <section className="wallet-analysis-panel" aria-labelledby="wallet-recent-title" data-testid="wallet-recent" data-state={recent.state}>
    <h3 id="wallet-recent-title">Activité récente</h3>
    {recent.state === 'ready' ? <ul className="wallet-recent-list">{recent.value.map(row=><li key={row.id}>
      <div><strong>Demande de reversement</strong><p>{formatWalletDate(row.date)} · {statuses[row.status]}</p></div>
      <strong>{formatXof(row.amount)}</strong>
    </li>)}</ul> : <p>{recent.state === 'empty' ? 'Aucune demande fournie.' : blockMessage(recent.state)}</p>}
  </section>
}
const defaultState: WalletDataState = {state:'unavailable',message:'Informations financières indisponibles.'}
export default function WalletOverview({ state = defaultState }: {state?: WalletDataState} = {}) {
  const [period,setPeriod] = useState<Period>(6)
  const view = presentOverview(state,period)
  const message = view.state === 'loading' ? 'Chargement des informations financières…' :
    view.state === 'refreshing' ? 'Actualisation des dernières données disponibles.' :
    view.state === 'restricted' ? 'Accès aux informations financières restreint.' :
    view.state === 'unavailable' ? 'Aucune donnée financière n’est chargée dans cet espace.' :
    view.balance.state === 'inconsistent' ? 'Les données financières présentent une incohérence.' : null
  return <section className="wallet-overview" aria-labelledby="wallet-overview-title">
    <h2 id="wallet-overview-title">Vue d’ensemble</h2>
    {message && <div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy">
      {view.state === 'unavailable' && <h3>Informations financières indisponibles</h3>}
      <p>{message}</p>
    </div></div>}
    <WalletAlerts state={state} balance={view.balance}/>
    <WalletKpis balance={view.balance}/>
    <div className="wallet-analysis-grid">
      <WalletDistribution balance={view.balance}/>
      <WalletPayoutChart chart={view.chart} period={period} onPeriod={setPeriod}/>
    </div>
    <WalletRecentActivity recent={view.recent}/>
  </section>
}
