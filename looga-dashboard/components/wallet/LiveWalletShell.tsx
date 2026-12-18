'use client'
import { useState, useEffect } from 'react'
import {
  LIVE_WALLET_TABS,
  liveWalletHref,
  resolveLiveWalletTab,
  type LiveWalletTab,
} from '../../lib/wallet/live-mvp'
import { useStatement } from '../../hooks/wallet/useStatement'
import { FinancialCard, Summary } from './FinancialCard'
import { Movements, Transfers } from './History'
import './fin.css'

const categories = [
  'Relevés de portefeuille',
  'Factures de commissions',
  'Justificatifs de reversement',
  'Rapports financiers par événement',
]
function Documents() {
  const [category, select] = useState('')
  return (
    <section>
      <h2>Mes documents</h2>
      <p>Retrouve tous tes documents financiers au même endroit.</p>
      <div className="fin-grid">
        {categories.map((c, i) => (
          <button key={c} aria-pressed={category === c} onClick={() => select(category === c ? '' : c)}>
            <span aria-hidden="true">0{i + 1} · </span>
            {c}
          </button>
        ))}
      </div>
      <h2>Historique</h2>
      <div className="fin-tools">
        <select aria-label="Année">
          <option>Toutes les années</option>
          <option>{new Date().getUTCFullYear()}</option>
        </select>
        <select aria-label="Catégorie" value={category} onChange={(e) => select(e.target.value)}>
          <option value="">Toutes les catégories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="fin-panel fin-empty">Aucun document disponible</div>
    </section>
  )
}
const faq = [
  [
    'Comment est calculé mon solde disponible ?',
    'Ton solde disponible correspond à tes revenus nets, déduction faite des retraits en cours et des montants déjà reversés.',
  ],
  [
    'Quand mes revenus sont-ils disponibles ?',
    'Tes revenus sont disponibles dès que le paiement de tes billets est confirmé et comptabilisé.',
  ],
  ['Quels sont les frais Looga ?', 'Looga prélève une commission de 8 % sur tes ventes de billets.'],
  [
    'Comment récupérer mon argent ?',
    'Lorsque les reversements seront disponibles, tu pourras demander un retrait partiel ou intégral de ton solde via Mobile Money, à partir de 1 000 FCFA.',
  ],
  [
    'Combien de temps prend un retrait ?',
    'À leur mise en service, les demandes de retrait auront un délai cible de traitement de 24 heures.',
  ],
  [
    'Quels sont les frais de retrait ?',
    'Les retraits seront sans frais pour toi lors de leur mise en service.',
  ],
]
function Help() {
  return (
    <section>
      <h2>Comprendre mon portefeuille</h2>
      <p>Tout savoir sur tes revenus et tes retraits.</p>
      {faq.map(([q, a]) => (
        <details key={q} name="wallet-faq">
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
      <a className="fin-link" href="mailto:contact@looga-ci.com">
        Contacter Looga ↗
      </a>
    </section>
  )
}
export default function LiveWalletShell({
  destination,
  identity,
  org,
  active,
}: {
  destination?: string | null
  identity: string
  org: string
  active: LiveWalletTab
}) {
  const { data, busy, hidden, error, toggle, reload } = useStatement(identity, org)
  const [tab, set] = useState(active)
  useEffect(() => {
    set(active)
  }, [active])
  useEffect(() => {
    const back = () => set(resolveLiveWalletTab(new URLSearchParams(location.search).get('tab')))
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const time = data
    ? new Intl.DateTimeFormat('fr-FR', {
        timeZone: 'Africa/Abidjan',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(data.asOf))
    : ''
  return (
    <div className="fin">
      <header className="fin-row fin-header">
        <div>
          <h1>Mon portefeuille</h1>
          <p>Tous tes revenus, au même endroit.</p>
        </div>
        <div className="fin-actions">
          <small role="status">
            {busy
              ? 'Actualisation…'
              : error
                ? data
                  ? 'Données non à jour'
                  : 'Lecture indisponible'
                : data
                  ? 'À jour · Dernière actualisation à ' + time
                  : ''}
          </small>
          <button className="fin-icon" disabled={busy} aria-label="Actualiser" onClick={reload}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 10A8 8 0 1 0 19 16M20 4V10H14" />
            </svg>
          </button>
        </div>
      </header>
      {error && (
        <div className="fin-warning fin-row" role="alert">
          {data
            ? 'Dernière lecture conservée. Vérifie ta connexion.'
            : 'Impossible de charger les informations financières.'}
          <button onClick={reload}>Réessayer</button>
        </div>
      )}
      {data && (
        <>
          <FinancialCard data={data} hidden={hidden} toggle={toggle} />
          <nav aria-label="Rubriques du portefeuille">
            {LIVE_WALLET_TABS.map((item) => (
              <button
                key={item.id}
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => {
                  if (tab !== item.id) {
                    window.history.pushState(null, '', liveWalletHref(item.id))
                    set(item.id)
                  }
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
          {tab === 'overview' && <Summary data={data} hidden={hidden} />}
          {tab === 'transactions' && <Movements data={data} hidden={hidden} stale={error || busy} />}
          {tab === 'payouts' && <><section className="fin-panel">
            <h2>Mobile Money</h2>
            <p>{destination && !hidden ? 'Téléphone personnel · '+destination : destination ? 'Numéro masqué' : 'Aucun numéro disponible'}</p>
            <a href="/account#contact">Gérer mon numéro dans Mon compte →</a>
            <p>Les retraits et les virements bancaires sont indisponibles.</p>
          </section><Transfers data={data} hidden={hidden} stale={error || busy} /></>}
          {tab === 'documents' && <Documents />}
        </>
      )}
      <Help />
    </div>
  )
}
