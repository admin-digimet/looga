'use client'
import '../../app/(dashboard)/wallet-preview/wallet-rich.css'
import type {WalletDataState} from '../../lib/wallet/types'
import type {ConfirmationSimulation} from '../../lib/wallet/withdrawal-confirmation'
import {presentBalanceCard} from '../../lib/wallet/balance-card'
import {presentOverview} from '../../lib/wallet/overview'
import {presentTransactions} from '../../lib/wallet/transactions'
import {presentPayoutHistory} from '../../lib/wallet/payout-history'
import {privacyValue,privacyHistoryState,MASK} from '../../lib/wallet/privacy'
import {usePrivacy} from './WalletPrivacyProvider'
import WalletBalanceCard from './WalletBalanceCard'
import WalletOverview from './WalletOverview'
import dynamic from 'next/dynamic'

// The active tab alone loads its history renderer; keep privacy gating outside the chunks.
const HistoryLoading=()=> <p role="status">Chargement de l’historique…</p>
const WalletTransactions=dynamic(()=>import('./WalletTransactions'),{loading:HistoryLoading})
const WalletPayouts=dynamic(()=>import('./WalletPayouts'),{loading:HistoryLoading})

const unavailable:WalletDataState={state:'unavailable',message:'Informations financières indisponibles.'}
const restricted:WalletDataState={state:'restricted',message:'Accès restreint.'}
const hasData=(state:WalletDataState)=>state.state==='ready'||state.state==='refreshing'
const message=(state:string)=>state==='restricted'?'Accès restreint.':state==='unavailable'?'Informations indisponibles.':state==='loading'?'Chargement des informations…':'Informations financières masquées.'
const labels=['Revenus cumulés','Reversements effectués','Fonds réservés','Solde disponible']

export function PrivacyBalance({state=unavailable,scopeKey='',simulate}:{state?:WalletDataState;scopeKey?:string;simulate?:ConfirmationSimulation}={}){
  const {hidden,authorized}=usePrivacy()
  const safe=authorized?state:restricted
  if(!hidden||!hasData(safe))return <WalletBalanceCard state={safe} scopeKey={scopeKey} simulate={simulate}/>
  const view=presentBalanceCard(safe)
  // Never mount the live card, its form or its pending confirmation in masked mode.
  return <section className="wallet-balance-card" aria-label="Solde du portefeuille" data-state="masked">
    <div className="wallet-balance-brand"><span>LOOGA PRO</span><span className="wallet-balance-currency">XOF</span></div>
    <dl className="wallet-balance-values">
      <div className="wallet-balance-primary"><dt>Solde disponible brut</dt><dd data-testid="wallet-gross">{privacyValue(view.gross)}</dd></div>
      <div className="wallet-balance-fee"><dt>Commission Looga (8 %)</dt><dd data-testid="wallet-fee">{privacyValue(view.fee)}</dd></div>
      <div className="wallet-balance-net"><dt>Montant net estimé</dt><dd data-testid="wallet-net">{privacyValue(view.net)}</dd></div>
    </dl>
    <button type="button" disabled className="wallet-balance-withdraw">Retirer mes fonds</button>
    <p className="wallet-balance-note">Désactive explicitement la confidentialité pour préparer un retrait.</p>
    <p className="wallet-balance-status" role="status" data-testid="wallet-balance-message">{message(view.state)}</p>
  </section>
}
export function PrivacyOverview({state=unavailable}:{state?:WalletDataState}={}){
  const {hidden,authorized}=usePrivacy()
  const safe=authorized?state:restricted
  if(!hidden||!hasData(safe))return <WalletOverview state={safe}/>
  const view=presentOverview(safe)
  const amount=view.balance.state==='ready'?MASK:'—'
  return <section className="wallet-overview" aria-labelledby="wallet-overview-title" data-state="masked">
    <h2 id="wallet-overview-title">Vue d’ensemble</h2>
    <section className="wallet-analysis-panel" aria-labelledby="wallet-vigilance-title" data-testid="wallet-vigilance" data-state="masked"><h3 id="wallet-vigilance-title">Vigilance financière</h3><p>Détails financiers masqués.</p></section>
    <dl className="wallet-kpis" data-testid="wallet-kpis" data-state="masked">{labels.map(label=><div key={label} className="wallet-analysis-panel wallet-kpi"><dt>{label}</dt><dd>{amount}</dd></div>)}</dl>
    <div className="wallet-analysis-grid">
      <section className="wallet-analysis-panel" data-testid="wallet-distribution"><h3>Répartition des fonds</h3><p>{view.balance.state==='ready'?'Graphique masqué.':message(view.balance.state)}</p></section>
      <section className="wallet-analysis-panel" data-testid="wallet-payout-chart" data-state="masked"><h3>Évolution des demandes de reversement</h3><p>{privacyHistoryState(view.chart.state)==='masked'?'Graphique masqué.':message(view.chart.state)}</p></section>
    </div>
    <section className="wallet-analysis-panel" data-testid="wallet-recent" data-state="masked"><h3>Activité récente</h3><p>{message(privacyHistoryState(view.recent.state))}</p></section>
  </section>
}
export function PrivacyTransactions({state=unavailable,scopeKey=''}:{state?:WalletDataState;scopeKey?:string}={}){
  const {hidden,authorized}=usePrivacy()
  const safe=authorized?state:restricted
  if(!hidden||!hasData(safe))return <WalletTransactions state={safe} scopeKey={scopeKey}/>
  const status=privacyHistoryState(presentTransactions(safe).state)
  return <section className="wallet-journal" aria-labelledby="wallet-transactions-title" data-testid="wallet-journal" data-state={status}><h2 id="wallet-transactions-title">Transactions</h2><p>L’historique de tes mouvements financiers.</p><div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{status==='masked'?'Historique masqué':message(status)}</h3><p>Les détails des opérations ne sont pas affichés.</p></div></div></section>
}
export function PrivacyPayouts({state=unavailable,scopeKey=''}:{state?:WalletDataState;scopeKey?:string}={}){
  const {hidden,authorized}=usePrivacy()
  const safe=authorized?state:restricted
  if(!hidden||!hasData(safe))return <WalletPayouts state={safe} scopeKey={scopeKey}/>
  const status=privacyHistoryState(presentPayoutHistory(safe).state)
  return <section className="wallet-payout-history" aria-labelledby="wallet-payouts-title" data-testid="wallet-payout-history" data-state={status}><h2 id="wallet-payouts-title">Reversements</h2><p>Suis tes demandes de reversement en toute transparence.</p><div className="wallet-overview-empty" role="status"><div className="wallet-overview-copy"><h3>{status==='masked'?'Historique masqué':message(status)}</h3><p>Les montants, destinations et détails ne sont pas affichés.</p></div></div></section>
}
