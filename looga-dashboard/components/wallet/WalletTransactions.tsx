/** R23.06 — Structural panel only. */
export default function WalletTransactions() {
  return (
    <section className="wallet-overview" aria-labelledby="wallet-transactions-title">
      <h2 id="wallet-transactions-title">Transactions</h2>
      <div className="wallet-overview-empty">
        <div className="wallet-overview-copy">
          <h3>Les transactions sont indisponibles</h3>
          <p>Aucune donnée de transaction n’est chargée dans cet espace.</p>
        </div>
      </div>
    </section>
  )
}
