/** R23.15 — Informational categories only; no document is generated or available. */
const documents = [
  { id: 'statement', label: 'Relevés financiers', subtitle: 'Synthèse de ton activité financière', format: 'PDF', description: 'Synthèse des recettes, commissions, reversements et soldes sur une période déterminée.' },
  { id: 'receipt', label: 'Justificatifs de reversement', subtitle: 'Historique des versements effectués', format: 'PDF', description: 'Justificatifs officiels associés aux reversements effectivement réalisés.' },
  { id: 'export', label: 'Exports de transactions', subtitle: 'Données pour ta comptabilité', format: 'CSV', description: 'Export des opérations financières autorisées pour faciliter ton suivi comptable.' },
] as const

function DocumentIcon({ kind }: { kind: typeof documents[number]['id'] }) {
  return <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'receipt' ? <path d="M5 3l2 2 3-2 2 2 2-2 3 2 2-2v18l-2-2-3 2-2-2-2 2-3-2-2 2V3ZM9 10h6m-6 4h6"/> :
      <><path d="M6 3h8l5 5v13H5V3h1Zm8 0v6h5"/>{kind === 'export' ? <path d="M8 12h8v6H8zM8 15h8m-4-3v6"/> : <path d="M8 13h8m-8 4h6"/>}</>}
  </svg>
}

export default function WalletDocuments() {
  return <section className="wallet-overview wallet-documents" aria-labelledby="wallet-documents-title" data-testid="wallet-documents" data-state="unavailable">
    <div className="wallet-documents-intro">
      <h2 id="wallet-documents-title">Mes documents</h2>
      <p>Tous tes documents financiers, au même endroit.</p>
    </div>
    <div className="wallet-documents-unavailable">
      <span className="wallet-documents-empty-icon"><svg aria-hidden="true" focusable="false" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 19V5h7l2 3h9v3M3 19l4-8h15l-4 8H3Z"/></svg></span>
      <h3>Documents indisponibles</h3>
      <p>La consultation et le téléchargement de tes documents financiers ne sont pas encore activés dans cet espace.</p>
      <p className="wallet-documents-lock"><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg> Accès documentaire non activé</p>
    </div>
    <div className="wallet-documents-types">
      <h3>Types de documents</h3>
      {documents.map(document => <details className="wallet-documents-type" name="wallet-document-type" key={document.id}>
        <summary>
          <span className="wallet-documents-type-icon"><DocumentIcon kind={document.id}/></span>
          <span className="wallet-documents-type-label"><strong>{document.label}</strong><span>{document.subtitle}</span></span>
          <svg className="wallet-documents-chevron" aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <div className="wallet-documents-type-detail">
          <p>{document.description}</p>
          <dl className="wallet-documents-format"><dt>Format envisagé</dt><dd>{document.format}</dd></dl>
          <p>Information uniquement. Aucun fichier disponible.</p>
        </div>
      </details>)}
    </div>
    <div className="wallet-documents-privacy">
      <svg aria-hidden="true" focusable="false" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3 8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6l8-3Z"/><rect x="9" y="10" width="6" height="5" rx="1"/><path d="M10 10V9a2 2 0 0 1 4 0v1"/></svg>
      <div><h3>Tes documents financiers sont confidentiels.</h3><p>Aucun document financier réel n’est généré ou enregistré dans cet aperçu.</p></div>
    </div>
  </section>
}
