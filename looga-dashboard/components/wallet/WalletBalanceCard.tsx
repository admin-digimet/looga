import type { WalletDataState } from '../../lib/wallet/types'
import { presentBalanceCard } from '../../lib/wallet/balance-card'

/** R23.07 — Common read-only presentation. No transport or withdrawal action. */
export default function WalletBalanceCard({ state }: { state: WalletDataState }) {
  const view = presentBalanceCard(state)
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
      <button type="button" disabled className="wallet-balance-withdraw" aria-describedby="wallet-withdraw-disabled">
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
