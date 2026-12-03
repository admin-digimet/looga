/** R23.05 — Structural overview, deliberately without financial data. */
export default function WalletOverview() {
  return (
    <section className="wallet-overview" aria-labelledby="wallet-overview-title">
      <h2 id="wallet-overview-title">Vue d’ensemble</h2>
      <div className="wallet-overview-empty">
        <svg className="wallet-overview-icon" aria-hidden="true" focusable="false" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2"/>
          <path d="M3 7h15a2 2 0 0 1 2 2v1"/>
          <path d="M22 10h-6a3 3 0 0 0 0 6h6zM16 13h.01"/>
        </svg>
        <div className="wallet-overview-copy">
          <h3>Informations financières indisponibles</h3>
          <p>Aucune donnée financière n’est chargée dans cet espace.</p>
        </div>
      </div>
    </section>
  )
}
