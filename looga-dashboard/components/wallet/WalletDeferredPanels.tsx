'use client'
import {lazy,Suspense} from 'react'
import type {WalletDataState} from '../../lib/wallet/types'
import type {ConfirmationSimulation} from '../../lib/wallet/withdrawal-confirmation'
import {presentBalanceCard} from '../../lib/wallet/balance-card'
import {usePrivacy} from './WalletPrivacyProvider'

// No financial snapshot is accepted by the immediate renderer.
// Rich panels retain the original privacy gates and validation.
type Status='loading'|'unavailable'|'restricted'
type Props={state?:WalletDataState;scopeKey?:string;simulate?:ConfirmationSimulation}
const unavailable:WalletDataState={state:'unavailable',message:'Informations financières indisponibles.'}
const restricted:WalletDataState={state:'restricted',message:'Accès restreint.'}
const statusState=(status:Status):WalletDataState=>status==='loading'?{state:'loading'}:status==='restricted'?restricted:unavailable
const RichBalance=lazy(()=>import('./WalletPrivacyPanels').then(m=>({default:m.PrivacyBalance})))
const RichOverview=lazy(()=>import('./WalletPrivacyPanels').then(m=>({default:m.PrivacyOverview})))
const RichTransactions=lazy(()=>import('./WalletPrivacyPanels').then(m=>({default:m.PrivacyTransactions})))
const RichPayouts=lazy(()=>import('./WalletPrivacyPanels').then(m=>({default:m.PrivacyPayouts})))

export function NoDataBalance({status}:{status:Status}){
  const view=presentBalanceCard(statusState(status))
  return (
    <section className="wallet-balance-card" aria-label="Solde du portefeuille" data-state={view.state}>
      <div className="wallet-balance-brand">
        <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7h15a2 2 0 0 1 2 2v1M22 10h-6a3 3 0 0 0 0 6h6zM16 13h.01"/>
        </svg>
        <span>LOOGA PRO</span>
        <span className="wallet-balance-currency">XOF</span>
      </div>
      <dl className="wallet-balance-values">
        <div className="wallet-balance-primary">
          <dt>Solde disponible brut</dt>
          <dd data-testid="wallet-gross">{view.gross}</dd>
        </div>
        <div className="wallet-balance-fee">
          <dt>Commission Looga (8 %)</dt>
          <dd data-testid="wallet-fee">{view.fee}</dd>
        </div>
        <div className="wallet-balance-net">
          <dt>Montant net estimé</dt>
          <dd data-testid="wallet-net">{view.net}</dd>
        </div>
      </dl>
      <button type="button" disabled className="wallet-balance-withdraw" aria-describedby="wallet-withdraw-disabled" aria-expanded={false}>
        <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>
        </svg>
        Retirer mes fonds
      </button>
      <p id="wallet-withdraw-disabled" className="wallet-balance-note">Retrait désactivé dans cet aperçu.</p>
      <p className="wallet-balance-status" role="status" data-testid="wallet-balance-message">{view.message}</p>
    </section>
  )
}
const labels=['Revenus cumulés','Reversements effectués','Fonds réservés','Solde disponible']
export function NoDataOverview({status}:{status:Status}){
  const block=status==='restricted'?'restricted':'unavailable'
  const message=status==='restricted'?'Accès restreint.':'Informations indisponibles.'
  return <section className="wallet-overview" aria-labelledby="wallet-overview-title">
    <h2 id="wallet-overview-title">Vue d’ensemble</h2>
    <div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy">
      {status==='unavailable'&&<h3>Informations financières indisponibles</h3>}
      <p>{status==='loading'?'Chargement des informations financières…':status==='restricted'?'Accès aux informations financières restreint.':'Aucune donnée financière n’est chargée dans cet espace.'}</p>
    </div></div>
    <section className="wallet-analysis-panel wallet-vigilance" aria-labelledby="wallet-vigilance-title" data-testid="wallet-vigilance" data-state={status}>
      <h3 id="wallet-vigilance-title">Vigilance financière</h3>
      <p>Points de suivi issus des informations financières disponibles.</p>
      <div role="status">{status==='loading'?<p>Chargement de la vigilance…</p>:status==='unavailable'?<p>Vigilance indisponible. L’absence de données ne signifie pas l’absence de risque.</p>:null}</div>
      {status==='restricted'&&<ul className="wallet-vigilance-list"><li data-signal="V05" className="wallet-vigilance-item wallet-vigilance-attention"><span className="wallet-vigilance-level">Attention</span><strong>Accès restreint</strong><p>Certaines informations ne sont pas accessibles avec tes autorisations actuelles.</p></li></ul>}
    </section>
    <dl className="wallet-kpis" data-testid="wallet-kpis" data-state={block}>{labels.map(label=><div className="wallet-analysis-panel wallet-kpi" key={label}><dt>{label}</dt><dd>—</dd></div>)}</dl>
    <div className="wallet-analysis-grid">
      <section className="wallet-analysis-panel" aria-labelledby="wallet-distribution-title" data-testid="wallet-distribution"><h3 id="wallet-distribution-title">Répartition des fonds</h3><p>{message}</p></section>
      <section className="wallet-analysis-panel" aria-labelledby="wallet-chart-title" data-testid="wallet-payout-chart" data-state={block}><h3 id="wallet-chart-title">Évolution des demandes de reversement</h3><p>Montants bruts par mois de création, tous statuts confondus.</p><p>{message}</p></section>
    </div>
    <section className="wallet-analysis-panel" aria-labelledby="wallet-recent-title" data-testid="wallet-recent" data-state={block}><h3 id="wallet-recent-title">Activité récente</h3><p>{message}</p></section>
  </section>
}
const transactionCopy={
  loading:['Chargement des transactions','Les informations financières sont en cours de chargement.'],
  unavailable:['Les transactions sont indisponibles','Aucune donnée de transaction n’est chargée dans cet espace.'],
  restricted:['Accès restreint','Tu ne disposes pas des autorisations nécessaires.'],
} as const
const payoutCopy={
  loading:['Chargement des reversements','Récupération des demandes de reversement.'],
  unavailable:['Les reversements sont indisponibles','Aucune demande de reversement n’est chargée dans cet espace.'],
  restricted:['Accès restreint','Tu ne disposes pas des autorisations nécessaires.'],
} as const
export function NoDataTransactions({status}:{status:Status}){
  const [title,description]=transactionCopy[status]
  return <section className="wallet-journal" aria-labelledby="wallet-transactions-title" data-testid="wallet-journal" data-state={status}><h2 id="wallet-transactions-title">Transactions</h2><p>L’historique de tes mouvements financiers.</p><div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{title}</h3><p>{description}</p></div></div></section>
}
export function NoDataPayouts({status}:{status:Status}){
  const [title,description]=payoutCopy[status]
  return <section className="wallet-payout-history" aria-labelledby="wallet-payouts-title" data-testid="wallet-payout-history" data-state={status}><h2 id="wallet-payouts-title">Reversements</h2><p>Suis tes demandes de reversement en toute transparence.</p><div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{title}</h3><p>{description}</p></div></div></section>
}
function useSafeState(state:WalletDataState){
  const {authorized}=usePrivacy()
  return authorized?state:restricted
}
export function PrivacyBalance({state=unavailable,scopeKey='',simulate}:Props={}){
  const safe=useSafeState(state)
  if(safe.state!=='ready'&&safe.state!=='refreshing')return <NoDataBalance status={safe.state}/>
  return <Suspense key={scopeKey} fallback={<NoDataBalance status="loading"/>}><RichBalance state={safe} scopeKey={scopeKey} simulate={simulate}/></Suspense>
}
export function PrivacyOverview({state=unavailable,scopeKey=''}:Props={}){
  const safe=useSafeState(state)
  if(safe.state!=='ready'&&safe.state!=='refreshing')return <NoDataOverview status={safe.state}/>
  return <Suspense key={scopeKey} fallback={<NoDataOverview status="loading"/>}><RichOverview state={safe}/></Suspense>
}
export function PrivacyTransactions({state=unavailable,scopeKey=''}:Props={}){
  const safe=useSafeState(state)
  if(safe.state!=='ready'&&safe.state!=='refreshing')return <NoDataTransactions status={safe.state}/>
  return <Suspense key={scopeKey} fallback={<NoDataTransactions status="loading"/>}><RichTransactions state={safe} scopeKey={scopeKey}/></Suspense>
}
export function PrivacyPayouts({state=unavailable,scopeKey=''}:Props={}){
  const safe=useSafeState(state)
  if(safe.state!=='ready'&&safe.state!=='refreshing')return <NoDataPayouts status={safe.state}/>
  return <Suspense key={scopeKey} fallback={<NoDataPayouts status="loading"/>}><RichPayouts state={safe} scopeKey={scopeKey}/></Suspense>
}
