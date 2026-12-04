'use client'
import {useState} from 'react'
import WalletHeader from './WalletHeader'
import {WalletPrivacyProvider} from './WalletPrivacyProvider'
import WalletPrivacyToggle from './WalletPrivacyToggle'
import {PrivacyBalance,PrivacyOverview,PrivacyTransactions,PrivacyPayouts} from './WalletDeferredPanels'
import WalletNavigation from './WalletNavigation'
import WalletAccounts from './WalletAccounts'
import WalletDocuments from './WalletDocuments'
import {WalletStateNotice} from './WalletStates'
import {useWallet} from '../../hooks/wallet/useWallet'
import {useWalletResilience} from '../../hooks/wallet/useWalletResilience'
import type {WalletTab,WalletDataState} from '../../lib/wallet/types'

// The default preview provider is synchronously known to have no financial transport.
const initialUnavailable:WalletDataState={state:'unavailable',message:'Informations financières indisponibles.'}

export default function WalletShell({active}:{active:WalletTab}){
  // The route is gated server-side. This constant is not an authenticated user or
  // a withdrawal scope. The default provider is strictly unavailable/in-memory.
  const {state,refresh}=useWallet('wallet-preview-local',true)
  const [requested,setRequested]=useState(false)
  // Render the known safe state on the first server/client paint, not a transient
  // loading tree. Explicit retry still uses the original hook and real loading state.
  const visibleState=state.state==='loading'&&!requested?initialUnavailable:state
  const resilience=useWalletResilience(visibleState,true,()=>{setRequested(true);refresh()})
  const safe=resilience.state
  const restricted=safe.state==='restricted'
  return <WalletPrivacyProvider authorized={!restricted}>
    <div className="looga-wallet"><div className="wallet-content">
      <WalletHeader><WalletPrivacyToggle/></WalletHeader>
      <PrivacyBalance state={safe}/>
      <WalletNavigation active={active}/>
      {active==='overview'?<PrivacyOverview state={safe}/>:active==='transactions'?<PrivacyTransactions state={safe}/>:active==='payouts'?<PrivacyPayouts state={safe}/>:active==='accounts'?<WalletAccounts/>:<WalletDocuments/>}
      <WalletStateNotice {...resilience}/>
    </div></div>
  </WalletPrivacyProvider>
}
