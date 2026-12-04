'use client'
import WalletHeader from './WalletHeader'
import {WalletPrivacyProvider} from './WalletPrivacyProvider'
import WalletPrivacyToggle from './WalletPrivacyToggle'
import {PrivacyBalance,PrivacyOverview,PrivacyTransactions,PrivacyPayouts} from './WalletPrivacyPanels'
import WalletNavigation from './WalletNavigation'
import WalletAccounts from './WalletAccounts'
import WalletDocuments from './WalletDocuments'
import {WalletStateNotice} from './WalletStates'
import {useWallet} from '../../hooks/wallet/useWallet'
import {useWalletResilience} from '../../hooks/wallet/useWalletResilience'
import type {WalletTab} from '../../lib/wallet/types'

export default function WalletShell({active}:{active:WalletTab}){
  // The route is gated server-side. This constant is not an authenticated user or
  // a withdrawal scope. The default provider is strictly unavailable/in-memory.
  const {state,refresh}=useWallet('wallet-preview-local',true)
  const resilience=useWalletResilience(state,true,refresh)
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
