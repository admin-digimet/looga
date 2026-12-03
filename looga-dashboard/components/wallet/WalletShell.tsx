import WalletHeader from './WalletHeader'
import WalletOverview from './WalletOverview'

/** Isolated server-rendered shell. No provider, actions or additional main landmark. */
export default function WalletShell() {
  return (
    <div className="looga-wallet">
      <div className="wallet-content">
        <WalletHeader />
        <WalletOverview />
      </div>
    </div>
  )
}
