import WalletHeader from './WalletHeader'
import WalletOverview from './WalletOverview'
import WalletNavigation from './WalletNavigation'
import WalletBalanceCard from './WalletBalanceCard'
import WalletTransactions from './WalletTransactions'
import WalletPayouts from './WalletPayouts'
import WalletAccounts from './WalletAccounts'
import WalletDocuments from './WalletDocuments'
import type { WalletTab } from '../../lib/wallet/types'

const panels = {
  overview: WalletOverview,
  transactions: WalletTransactions,
  payouts: WalletPayouts,
  accounts: WalletAccounts,
  documents: WalletDocuments,
} satisfies Record<WalletTab, () => React.JSX.Element>

export default function WalletShell({ active }: { active: WalletTab }) {
  const Panel = panels[active]
  return (
    <div className="looga-wallet">
      <div className="wallet-content">
        <WalletHeader />
        <WalletBalanceCard state={{ state: 'unavailable', message: 'Solde indisponible.' }} />
        <WalletNavigation active={active} />
        <Panel />
      </div>
    </div>
  )
}
