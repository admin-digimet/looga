'use client'
import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import Link from 'next/link'
import './wallet-live.css'
import {WalletPrivacyProvider,usePrivacy} from './WalletPrivacyProvider'
import {PrivacyTransactions,PrivacyPayouts} from './WalletDeferredPanels'
import {useWallet} from '../../hooks/wallet/useWallet'
import {liveWalletProvider} from '../../lib/wallet/live-transport'
import {LIVE_WALLET_TABS,liveWalletHref,currentWithdrawalAmount,type LiveWalletTab} from '../../lib/wallet/live-mvp'
import {presentBalanceCard} from '../../lib/wallet/balance-card'
import {presentOverview} from '../../lib/wallet/overview'
import {formatXof} from '../../lib/wallet/formatters'
import {livePrivacyValue} from '../../lib/wallet/live-mvp'
import {NewPayoutModal} from '../../app/(dashboard)/payouts/NewPayoutModal'
import type {WalletDataState} from '../../lib/wallet/types'

const CompactPayoutHistory=lazy(()=>import('./LivePayoutHistory'))
function LivePrivacyToggle(){
  const {hidden,toggle,authorized}=usePrivacy()
  return <div className="wallet-privacy-control">
    <button type="button" className="wallet-privacy-toggle" data-testid="wallet-privacy-toggle" aria-label="Mode confidentialité" title={hidden?'Afficher les informations':'Masquer les informations'} aria-pressed={hidden} aria-describedby="live-privacy-status" disabled={!authorized} onClick={toggle}>
      <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{hidden&&<path d="M3 3l18 18"/>}</svg>
    </button>
    <p id="live-privacy-status" role="status" data-testid="wallet-privacy-status" className="wallet-live-sr">{hidden?'Mode confidentialité activé':'Mode confidentialité désactivé'}</p>
  </div>
}
function LiveNavigation({active}:{active:LiveWalletTab}){
  const ref=useRef<HTMLElement>(null)
  useEffect(()=>{
    const nav=ref.current
    const item=nav?.querySelector<HTMLElement>('[aria-current="page"]')
    if(!nav||!item)return
    const reveal=()=>{
      const n=nav.getBoundingClientRect(),a=item.getBoundingClientRect()
      if(a.left<n.left)nav.scrollLeft+=a.left-n.left-4
      else if(a.right>n.right)nav.scrollLeft+=a.right-n.right+4
    }
    reveal()
    const observer=new ResizeObserver(reveal)
    observer.observe(nav)
    return ()=>observer.disconnect()
  },[active])
  return <nav ref={ref} className="wallet-navigation" aria-label="Navigation du portefeuille">
    {LIVE_WALLET_TABS.map(tab=><Link key={tab.id} href={liveWalletHref(tab.id)} className="wallet-nav-link" prefetch={false} scroll={false} aria-current={active===tab.id?'page':undefined}>{tab.label}</Link>)}
  </nav>
}
function LivePayouts({state,scopeKey}:{state:WalletDataState;scopeKey:string}){
  const {hidden,authorized}=usePrivacy()
  if(hidden||!authorized||(state.state!=='ready'&&state.state!=='refreshing'))return <PrivacyPayouts state={state} scopeKey={scopeKey}/>
  return <Suspense fallback={<p role="status">Chargement des reversements…</p>}><CompactPayoutHistory state={state} scopeKey={scopeKey}/></Suspense>
}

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
  const show=(value:string)=>hidden?livePrivacyValue(value):value
  return <section className="wallet-balance-card" aria-label="Solde du portefeuille" data-state={hidden?'masked':view.state}>
    <div className="wallet-balance-brand"><span>LOOGA PRO</span><span className="wallet-balance-currency">XOF</span></div>
    <dl className="wallet-balance-values">
      <div className="wallet-balance-primary"><dt>Solde retirable actuel · brut</dt><dd data-testid="wallet-gross">{show(view.gross)}</dd></div>
      <div className="wallet-balance-fee"><dt>Commission estimée (8 %)</dt><dd data-testid="wallet-fee">{show(view.fee)}</dd></div>
      <div className="wallet-balance-net"><dt>Montant net estimé</dt><dd data-testid="wallet-net">{show(view.net)}</dd></div>
    </dl>
    <div className="wallet-live-balance-actions">
      <div className="wallet-live-balance-copy">
        <p className="wallet-balance-note">{hidden?'Affiche tes montants pour retirer.':amount!==null?'Reversement soumis à validation.':'Retrait indisponible.'}</p>
        <p role="status" className="wallet-balance-status">{view.state==='ready'?'Estimation pour un retrait intégral.':view.message}</p>
      </div>
      {amount!==null?<ExistingWithdrawal key={amount} available={amount} onCreated={refresh}/>:<button type="button" disabled className="wallet-balance-withdraw">Retirer mes fonds</button>}
    </div>
  </section>
}
function LiveOverview({state}:{state:WalletDataState}){
  const {hidden,authorized}=usePrivacy()
  const safe:WalletDataState=authorized?state:{state:'restricted',message:'Accès restreint.'}
  const view=presentOverview(safe)
  const b=view.balance.state==='ready'?view.balance.value:null
  const values=[b?.grossRevenue??null,b?.grossWithdrawn??null,b?.grossReserved??null,b?.grossAvailable??null]
  const labels=['Recettes (calcul actuel)','Reversements bruts effectués','Fonds réservés','Solde retirable actuel']
  return <section className="wallet-overview" aria-labelledby="wallet-overview-title">
    <h2 id="wallet-overview-title">Synthèse</h2>
    <dl className="wallet-kpis">{labels.map((label,i)=><div className="wallet-analysis-panel wallet-kpi" key={label}><dt>{label}</dt><dd>{hidden?livePrivacyValue(formatXof(values[i])):formatXof(values[i])}</dd></div>)}</dl>
    <div className="wallet-analysis-panel"><h3>Comprendre mon solde</h3><p>Solde calculé selon les reversements actuels. Le rapprochement des paiements, les fonds indisponibles et le délai de 48 h ne sont pas encore intégrés.</p></div>
  </section>
}
function LiveDocuments(){
  return <section className="wallet-overview wallet-documents" aria-labelledby="wallet-documents-title" data-state="unavailable">
    <div className="wallet-documents-intro"><h2 id="wallet-documents-title">Documents</h2><p>Justificatifs de reversement PDF.</p></div>
    <div className="wallet-documents-unavailable" role="status"><h3>Justificatifs indisponibles</h3><p>Les justificatifs seront disponibles après vérification des versements. Aucun PDF officiel n’est généré actuellement.</p></div>
  </section>
}
export default function LiveWalletShell({active,identity}:{active:LiveWalletTab;identity:string}){
  const {state,refresh}=useWallet(identity,true,liveWalletProvider)
  return <WalletPrivacyProvider key={identity} scopeKey={identity} authorized={state.state!=='restricted'}>
    <div className="looga-wallet wallet-live"><div className="wallet-content">
      <header className="wallet-header"><div className="wallet-header-copy"><h1>Mon portefeuille</h1><p>Gère tes recettes et tes reversements.</p></div><LivePrivacyToggle/></header>
      <LiveBalance state={state} refresh={refresh}/>
      <LiveNavigation active={active}/>
      {active==='overview'?<LiveOverview state={state}/>:active==='transactions'?<PrivacyTransactions state={state} scopeKey={identity}/>:active==='payouts'?<LivePayouts state={state} scopeKey={identity}/>:<LiveDocuments/>}
      <button type="button" className="btn btn-ghost" disabled={state.state==='loading'||state.state==='refreshing'||state.state==='restricted'} onClick={refresh}>Actualiser</button>
    </div></div>
  </WalletPrivacyProvider>
}
