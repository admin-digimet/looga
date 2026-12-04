/** R23.14 — Informational only: no stored destination is available. */
const methods = [
  { id: 'wave', label: 'Wave', category: 'Mobile Money', description: 'Réception sur un compte Wave à partir d’un numéro de téléphone.' },
  { id: 'orange', label: 'Orange Money', category: 'Mobile Money', description: 'Réception sur un compte Orange Money à partir d’un numéro de téléphone.' },
  { id: 'mtn', label: 'MTN Mobile Money', category: 'Mobile Money', description: 'Réception sur un compte MTN Mobile Money à partir d’un numéro de téléphone.' },
  { id: 'bank', label: 'Virement bancaire', category: 'Compte bancaire', description: 'Réception sur un compte bancaire à partir des coordonnées du bénéficiaire.' },
] as const

function MethodIcon({ method }: { method: typeof methods[number]['id'] }) {
  return <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {method === 'wave' ? <path d="M2 8c3-4 5 4 8 0s5 4 8 0 4 0 4 0M2 15c3-4 5 4 8 0s5 4 8 0 4 0 4 0"/> :
      method === 'bank' ? <path d="m3 9 9-5 9 5H3ZM5 11v7m5-7v7m4-7v7m5-7v7M3 20h18"/> :
      <><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M10 17h4"/></>}
  </svg>
}

export default function WalletAccounts() {
  return <section className="wallet-overview wallet-accounts" aria-labelledby="wallet-accounts-title" data-testid="wallet-accounts" data-state="unavailable">
    <div className="wallet-accounts-intro">
      <h2 id="wallet-accounts-title">Mes comptes</h2>
      <p>Gère les destinations de tes futurs reversements.</p>
    </div>
    <div className="wallet-accounts-unavailable">
      <span className="wallet-accounts-empty-icon"><svg aria-hidden="true" focusable="false" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M20 8V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-2M3 7h15a2 2 0 0 1 2 2v1M22 10h-6a3 3 0 0 0 0 6h6zM16 13h.01"/></svg></span>
      <h3>Comptes enregistrés indisponibles</h3>
      <p>L’enregistrement et la consultation de tes comptes de destination ne sont pas encore disponibles dans cet espace.</p>
      <p className="wallet-accounts-lock"><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Gestion sécurisée non activée</p>
    </div>
    <div className="wallet-accounts-methods">
      <h3>Moyens de reversement</h3>
      {methods.map(method => <details className="wallet-accounts-method" name="wallet-destination-method" key={method.id}>
        <summary>
          <span className={'wallet-accounts-method-icon wallet-accounts-icon-'+method.id}><MethodIcon method={method.id}/></span>
          <span className="wallet-accounts-method-label"><strong>{method.label}</strong><span>{method.category}</span></span>
          <svg className="wallet-accounts-chevron" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <div className="wallet-accounts-method-detail"><p>{method.description}</p><p>Information uniquement. Aucun compte connecté ou vérifié.</p></div>
      </details>)}
    </div>
    <div className="wallet-accounts-privacy">
      <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3Z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V9a2 2 0 0 1 4 0v1"/></svg>
      <div><h3>Tes informations financières</h3><p>Aucune coordonnée bancaire n’est enregistrée dans cet aperçu.</p></div>
    </div>
  </section>
}
