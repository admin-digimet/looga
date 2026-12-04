'use client'
import WalletHeader from './WalletHeader'
import WalletNavigation from './WalletNavigation'
import WalletPrivacyToggle from './WalletPrivacyToggle'
import {WalletPrivacyProvider,usePrivacy} from './WalletPrivacyProvider'
import {PrivacyBalance,PrivacyOverview,PrivacyTransactions} from './WalletDeferredPanels'
import WalletAccounts from './WalletAccounts'
import WalletDocuments from './WalletDocuments'
import {useWallet} from '../../hooks/wallet/useWallet'
import {liveWalletProvider} from '../../lib/wallet/live-transport'
import {PayoutsClient} from '../../app/(dashboard)/payouts/PayoutsClient'
import type {WalletTab,WalletDataState} from '../../lib/wallet/types'

function ExistingPayouts({state,refresh}:{state:WalletDataState;refresh:()=>void}){
  const {hidden,authorized}=usePrivacy()
  if(hidden||!authorized||state.state!=='ready')return <p role="status">Reversements masqués ou indisponibles.</p>
  return <PayoutsClient onPayoutCreated={refresh}/>
}

export default function LiveWalletShell({active,identity}:{active:WalletTab;identity:string}){
  const {state,refresh}=useWallet(identity,true,liveWalletProvider)
  return <WalletPrivacyProvider key={identity} scopeKey={identity} authorized={state.state!=='restricted'}>
    <div className="looga-wallet"><div className="wallet-content">
      <WalletHeader><WalletPrivacyToggle/></WalletHeader>
      <PrivacyBalance state={state} scopeKey={identity}/>
      <WalletNavigation active={active} live/>
      {active==='overview'?<PrivacyOverview state={state} scopeKey={identity}/>:active==='transactions'?<PrivacyTransactions state={state} scopeKey={identity}/>:active==='payouts'?<ExistingPayouts state={state} refresh={refresh}/>:active==='accounts'?<WalletAccounts/>:<WalletDocuments/>}
      <button type="button" className="btn btn-ghost" onClick={refresh}>Actualiser</button>
    </div></div>
  </WalletPrivacyProvider>
}
