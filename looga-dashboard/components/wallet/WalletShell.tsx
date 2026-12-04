import WalletHeader from './WalletHeader'
import {WalletPrivacyProvider} from './WalletPrivacyProvider'
import WalletPrivacyToggle from './WalletPrivacyToggle'
import {PrivacyBalance,PrivacyOverview,PrivacyTransactions,PrivacyPayouts} from './WalletPrivacyPanels'
import WalletNavigation from './WalletNavigation'
import WalletAccounts from './WalletAccounts'
import WalletDocuments from './WalletDocuments'
import type { WalletTab } from '../../lib/wallet/types'

const panels = {
  overview: PrivacyOverview,
  transactions: PrivacyTransactions,
  payouts: PrivacyPayouts,
  accounts: WalletAccounts,
  documents: WalletDocuments,
} satisfies Record<WalletTab, () => React.JSX.Element>

export default function WalletShell({ active }: { active: WalletTab }) {
  const Panel = panels[active]
  return (
    <WalletPrivacyProvider>
    <div className="looga-wallet">
      <div className="wallet-content">
        <WalletHeader><WalletPrivacyToggle/></WalletHeader>
        <PrivacyBalance state={{ state: 'unavailable', message: 'Solde indisponible.' }} />
        <WalletNavigation active={active} />
        <Panel />
      </div>
    </div>
    </WalletPrivacyProvider>
  )
}
