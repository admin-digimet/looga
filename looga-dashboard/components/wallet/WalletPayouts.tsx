/** R23.06 — Structural panel only. */
export default function WalletPayouts() {
  return (
    <section className="wallet-overview" aria-labelledby="wallet-payouts-title">
      <h2 id="wallet-payouts-title">Reversements</h2>
      <div className="wallet-overview-empty">
        <div className="wallet-overview-copy">
          <h3>Les reversements sont indisponibles</h3>
          <p>Aucune demande de reversement n’est chargée dans cet espace.</p>
        </div>
      </div>
    </section>
  )
}
