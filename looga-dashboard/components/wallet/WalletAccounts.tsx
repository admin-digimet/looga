/** R23.06 — Structural panel only. */
export default function WalletAccounts() {
  return (
    <section className="wallet-overview" aria-labelledby="wallet-accounts-title">
      <h2 id="wallet-accounts-title">Comptes</h2>
      <div className="wallet-overview-empty">
        <div className="wallet-overview-copy">
          <h3>Les comptes sont indisponibles</h3>
          <p>Aucun moyen de réception des fonds n’est chargé dans cet espace.</p>
        </div>
      </div>
    </section>
  )
}
