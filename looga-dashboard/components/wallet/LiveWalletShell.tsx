'use client'
import {useState} from 'react'
import Link from 'next/link'
import WalletPrivacyToggle from './WalletPrivacyToggle'
import {WalletPrivacyProvider,usePrivacy} from './WalletPrivacyProvider'
import {PrivacyTransactions,PrivacyPayouts} from './WalletDeferredPanels'
import {useWallet} from '../../hooks/wallet/useWallet'
import {liveWalletProvider} from '../../lib/wallet/live-transport'
import {LIVE_WALLET_TABS,liveWalletHref,currentWithdrawalAmount,type LiveWalletTab} from '../../lib/wallet/live-mvp'
import {presentBalanceCard} from '../../lib/wallet/balance-card'
import {presentOverview} from '../../lib/wallet/overview'
import {formatXof} from '../../lib/wallet/formatters'
import {privacyValue} from '../../lib/wallet/privacy'
import {NewPayoutModal} from '../../app/(dashboard)/payouts/NewPayoutModal'
import type {WalletDataState} from '../../lib/wallet/types'

function ExistingWithdrawal({available,onCreated}:{available:number;onCreated:()=>void}){
  const [opened,setOpened]=useState(false)
  return <>
    <button type="button" className="wallet-balance-withdraw" aria-expanded={opened} onClick={()=>setOpened(true)}>Retirer mes fonds</button>
    {opened&&<NewPayoutModal available={available} onClose={()=>{setOpened(false);onCreated()}} onCreated={()=>{setOpened(false);onCreated()}}/>}
  </>
}
function LiveBalance({state,refresh}:{state:WalletDataState;refresh:()=>void}){
  const {hidden,authorized}=usePrivacy()
  const safe:WalletDataState=authorized?state:{state:'restricted',message:'Accès restreint.'}
  const view=presentBalanceCard(safe)
  const amount=currentWithdrawalAmount(safe,authorized,hidden)
  const show=(value:string)=>hidden?privacyValue(value):value
  return <section className="wallet-balance-card" aria-label="Solde du portefeuille" data-state={hidden?'masked':view.state}>
    <div className="wallet-balance-brand"><span>LOOGA PRO</span><span className="wallet-balance-currency">XOF</span></div>
    <dl className="wallet-balance-values">
      <div className="wallet-balance-primary"><dt>Solde retirable brut (calcul actuel)</dt><dd data-testid="wallet-gross">{show(view.gross)}</dd></div>
      <div className="wallet-balance-fee"><dt>Commission estimée (8 %)</dt><dd data-testid="wallet-fee">{show(view.fee)}</dd></div>
      <div className="wallet-balance-net"><dt>Montant net estimé</dt><dd data-testid="wallet-net">{show(view.net)}</dd></div>
    </dl>
    {amount!==null?<ExistingWithdrawal key={amount} available={amount} onCreated={refresh}/>:<button type="button" disabled className="wallet-balance-withdraw">Retirer mes fonds</button>}
    <p className="wallet-balance-note">{hidden?'Affiche les montants pour accéder au retrait.':amount!==null?'Demande soumise au circuit de validation existant.':'Retrait indisponible.'}</p>
    <p role="status" className="wallet-balance-status">{view.message}</p>
  </section>
}
function LiveOverview({state}:{state:WalletDataState}){
  const {hidden,authorized}=usePrivacy()
  const safe:WalletDataState=authorized?state:{state:'restricted',message:'Accès restreint.'}
  const view=presentOverview(safe)
  const b=view.balance.state==='ready'?view.balance.value:null
  const values=[b?.grossRevenue??null,b?.grossWithdrawn??null,b?.grossReserved??null,b?.grossAvailable??null]
  const labels=['Recettes selon le calcul actuel','Reversements bruts effectués','Fonds réservés','Solde retirable actuel']
  return <section className="wallet-overview" aria-labelledby="wallet-overview-title">
    <h2 id="wallet-overview-title">Synthèse</h2>
    <dl className="wallet-kpis">{labels.map((label,i)=><div className="wallet-analysis-panel wallet-kpi" key={label}><dt>{label}</dt><dd>{hidden?privacyValue(formatXof(values[i])):formatXof(values[i])}</dd></div>)}</dl>
    <div className="wallet-analysis-panel"><h3>Comprendre mon solde</h3><p>Les montants proviennent du système de reversement existant. Le rapprochement complet, la distinction des fonds indisponibles et la règle des 48 heures restent à raccorder.</p></div>
  </section>
}
function LiveDocuments(){
  return <section className="wallet-overview wallet-documents" aria-labelledby="wallet-documents-title" data-state="unavailable">
    <div className="wallet-documents-intro"><h2 id="wallet-documents-title">Documents</h2><p>Justificatifs de reversement PDF.</p></div>
    <div className="wallet-documents-unavailable" role="status"><h3>Justificatifs indisponibles</h3><p>Le téléchargement sera disponible après raccordement aux preuves de versement confirmées. Aucun document officiel n’est généré actuellement.</p></div>
  </section>
}
export default function LiveWalletShell({active,identity}:{active:LiveWalletTab;identity:string}){
  const {state,refresh}=useWallet(identity,true,liveWalletProvider)
  return <WalletPrivacyProvider key={identity} scopeKey={identity} authorized={state.state!=='restricted'}>
    <div className="looga-wallet"><div className="wallet-content">
      <header className="wallet-header"><div className="wallet-header-copy"><h1>Mon portefeuille</h1><p>Gère tes recettes et tes reversements.</p></div><WalletPrivacyToggle/></header>
      <LiveBalance state={state} refresh={refresh}/>
      <nav className="wallet-navigation" aria-label="Navigation du portefeuille">
        {LIVE_WALLET_TABS.map(tab=><Link key={tab.id} href={liveWalletHref(tab.id)} className="wallet-nav-link" prefetch={false} scroll={false} aria-current={active===tab.id?'page':undefined}>{tab.label}</Link>)}
      </nav>
      {active==='overview'?<LiveOverview state={state}/>:active==='transactions'?<PrivacyTransactions state={state} scopeKey={identity}/>:active==='payouts'?<PrivacyPayouts state={state} scopeKey={identity}/>:<LiveDocuments/>}
      <button type="button" className="btn btn-ghost" disabled={state.state==='loading'||state.state==='refreshing'||state.state==='restricted'} onClick={refresh}>Actualiser</button>
    </div></div>
  </WalletPrivacyProvider>
}
