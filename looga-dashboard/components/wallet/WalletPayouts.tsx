'use client'
import { useState } from 'react'
import type { WalletDataState } from '../../lib/wallet/types'
import { presentPayoutHistory,payoutTimeline,payoutMethods,payoutStatuses } from '../../lib/wallet/payout-history'
import type { PayoutGroup,PayoutHistory,HistoryRow } from '../../lib/wallet/payout-history'
import { formatXof,formatWalletDate } from '../../lib/wallet/formatters'

const defaultState:WalletDataState={state:'unavailable',message:'Les reversements sont indisponibles.'}
const groups: {key:PayoutGroup;label:string}[]=[{key:'progress',label:'En cours'},{key:'paid',label:'Effectués'},{key:'rejected',label:'Refusés'}]
type Available=Extract<PayoutHistory,{groups:unknown}>
const states={
  loading:['Chargement des reversements','Récupération des demandes de reversement.'],
  unavailable:['Les reversements sont indisponibles','Aucune demande de reversement n’est chargée dans cet espace.'],
  restricted:['Accès restreint','Tu ne disposes pas des autorisations nécessaires.'],
  invalid:['Données de reversement incohérentes','Les demandes ne peuvent pas être présentées en toute sécurité.'],
} as const
function PayoutSummary({view}:{view:Available}){
  return <dl className="wallet-payout-kpis" aria-label="Résumé des demandes fournies">
    <div><dt>Demandes en cours · brut</dt><dd data-testid="payout-progress-total">{formatXof(view.totals.progress.grossAmount)}</dd><dd className="wallet-payout-count">{view.totals.progress.count} demande(s)</dd></div>
    <div><dt>Demandes payées · brut</dt><dd data-testid="payout-paid-total">{formatXof(view.totals.paid.grossAmount)}</dd><dd className="wallet-payout-count">{view.totals.paid.count} demande(s)</dd></div>
  </dl>
}
function PayoutStatusTabs({view,active,onChange}:{view:Available;active:PayoutGroup;onChange:(group:PayoutGroup)=>void}){
  return <div role="group" aria-label="Catégories de reversements" className="wallet-payout-tabs">
    {groups.map(g=><button type="button" key={g.key} aria-pressed={g.key===active} onClick={()=>onChange(g.key)}>{g.label} ({view.totals[g.key].count})</button>)}
  </div>
}
function PayoutTimeline({row}:{row:HistoryRow}){
  return <ol className="wallet-payout-timeline" aria-label="Suivi de la demande">
    {payoutTimeline(row).map(stage=><li key={stage.label} className={'wallet-payout-stage wallet-payout-stage-'+stage.state}>
      <span className="wallet-payout-marker" aria-hidden="true">{stage.state==='done'?'✓':stage.state==='rejected'?'×':'○'}</span>
      <div><strong>{stage.label}</strong><span>{stage.state==='waiting'?'Étape non confirmée':stage.date?formatWalletDate(stage.date):'Date non renseignée'}</span></div>
    </li>)}
  </ol>
}
function PayoutCard({row}:{row:HistoryRow}){
  return <li className="wallet-payout-card">
    <div className="wallet-payout-card-header">
      <div className="wallet-payout-method"><span className="wallet-payout-method-icon" aria-hidden="true">{row.method==='bank_transfer'?'↔':'▣'}</span><div><strong>{payoutMethods[row.method]}</strong><span>{row.maskedDestination??'Destination non renseignée'}</span></div></div>
      <span className={'wallet-payout-status wallet-payout-status-'+row.status}>{payoutStatuses[row.status]}</span>
    </div>
    <div className="wallet-payout-amounts">
      <dl className="wallet-payout-gross-list"><dt>Montant brut demandé</dt><dd className="wallet-payout-gross">{formatXof(row.grossAmount)}</dd></dl>
      <dl className="wallet-payout-estimates"><div><dt>Commission estimée (8 %)</dt><dd>{formatXof(row.estimatedCommission)}</dd></div><div><dt>Net estimé</dt><dd>{formatXof(row.estimatedNet)}</dd></div></dl>
    </div>
    <p>Demandé le {formatWalletDate(row.createdAt)}</p>
    <details>
      <summary>Voir le suivi</summary>
      <PayoutTimeline row={row}/>
      {row.status==='rejected'&&<p className="wallet-payout-refusal">Motif indisponible.</p>}
      {row.status==='paid'&&<p>Montant net réellement versé et justificatif bancaire non disponibles.</p>}
    </details>
  </li>
}
function PayoutList({view}:{view:Available}){
  const [active,setActive]=useState<PayoutGroup>('progress')
  return <>
    {view.state==='refreshing'&&<p role="status">Actualisation des reversements disponibles…</p>}
    <PayoutSummary view={view}/>
    <PayoutStatusTabs view={view} active={active} onChange={setActive}/>
    {view.groups[active].length?<ul key={active} className="wallet-payout-list">{view.groups[active].map(row=><PayoutCard key={row.id} row={row}/>)}</ul>:
      <div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>Aucune demande fournie</h3><p>Aucun reversement ne figure dans les données disponibles pour cette catégorie.</p></div></div>}
    <p>Montants en FCFA · Heure d’Abidjan. Totaux limités aux demandes fournies.</p>
  </>
}
export default function WalletPayouts({state=defaultState,scopeKey=''}:{state?:WalletDataState;scopeKey?:string}={}){
  const view=presentPayoutHistory(state)
  return <section className="wallet-payout-history" aria-labelledby="wallet-payouts-title" data-testid="wallet-payout-history" data-state={view.state}>
    <h2 id="wallet-payouts-title">Reversements</h2>
    <p>Suis tes demandes de reversement en toute transparence.</p>
    {'groups' in view?<PayoutList key={scopeKey} view={view}/>:<div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{states[view.state][0]}</h3><p>{states[view.state][1]}</p></div></div>}
  </section>
}
