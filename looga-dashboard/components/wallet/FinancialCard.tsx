import type { Amount, Snapshot } from '../../lib/wallet/ledger'
import { formatXof } from '../../lib/wallet/formatters'
export function money(n: Amount, hidden: boolean) {
  if (n === null) return 'Indisponible'
  if (hidden) return '•••••• FCFA'
  return (n < 0 ? '−' : '') + formatXof(Math.abs(n))
}
const labels = [
  'Revenus bruts',
  'Commissions Looga',
  'Revenus nets',
  'Total reversé',
  'Retraits en cours',
  'Solde disponible',
]
const paths = [
  'M4 17L10 11L14 15L21 6M14 6H21V13',
  'M5 19L19 5M7 4a3 3 0 1 0 .1 0M17 14a3 3 0 1 0 .1 0',
  'M3 12L9 18L21 6',
  'M5 19L19 5M6 5H19V18',
  'M12 3a9 9 0 1 0 .1 0M12 7V12L16 14',
  'M3 6H20V20H3ZM3 6L16 2V6M20 11H14V15H20',
]
export function FinancialCard({
  data,
  hidden,
  toggle,
}: {
  data: Snapshot
  hidden: boolean
  toggle: () => void
}) {
  const { gross, fees, net, paid, held, available } = data.summary
  const values = [gross, fees, net, paid, held, available].map((n) => money(n, hidden))
  return (
    <>
      <section className="fin-card" aria-label="Portefeuille XOF">
        <div className="fin-row">
          <strong className="fin-brand">
            LOOGA <i>PRO</i>
          </strong>
          <span>XOF</span>
        </div>
        <div className="fin-row">
          <div>
            <span>Solde disponible</span>
            <strong key={String(hidden)} className="fin-amount">
              {values[5]}
            </strong>
          </div>
          <button
            aria-label={hidden ? 'Afficher les montants' : 'Masquer les montants'}
            aria-pressed={!hidden}
            className="fin-icon"
            onClick={toggle}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12Q12 -3 22 12Q12 27 2 12ZM12 9a3 3 0 1 0 .1 0" />
              {hidden && <path d="M3 3L21 21" />}
            </svg>
          </button>
        </div>
        <div className="fin-breakdown">
          {values.slice(0, 3).map((v, i) => (
            <div key={i}>
              <span>{i === 1 ? 'Commissions (8 %)' : labels[i]}</span>
              <b>{v}</b>
            </div>
          ))}
        </div>
        <div className="fin-row fin-freeze">
          <button disabled>Retirer mes fonds</button>
          <span>Les reversements sont temporairement indisponibles.</span>
        </div>
      </section>
      {data.anomaly ? (
        <p className="fin-warning" role="alert">
          Données incohérentes ou incomplètes. Le solde ne peut pas être établi.
        </p>
      ) : fees === null ? (
        <p className="fin-warning">
          Certaines commissions historiques ne sont pas vérifiables. Le net et le solde sont
          indisponibles.
        </p>
      ) : null}
    </>
  )
}
export function Summary({ data, hidden }: { data: Snapshot; hidden: boolean }) {
  const { gross, fees, net, paid, held, available } = data.summary
  const values = [gross, fees, net, paid, held, available].map((n) => money(n, hidden))
  return (
    <section>
      <h2>Synthèse financière</h2>
      <div className="fin-grid">
        {labels.map((label, i) => (
          <article key={label} className={'fin-tone-' + i}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={paths[i]} />
            </svg>
            <span>{label}</span>
            <strong>{values[i]}</strong>
          </article>
        ))}
      </div>
    </section>
  )
}
