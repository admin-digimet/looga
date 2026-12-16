import { useState, useRef, useEffect, type ReactNode } from 'react'
import { statuses, type Snapshot, type Entry, type Transfer } from '../../lib/wallet/ledger'
import { money } from './FinancialCard'
import { when, statement } from '../../lib/wallet/statement-export'
type Props = { data: Snapshot; hidden: boolean; stale: boolean }
function Detail({ close, children, title }: { close: () => void; children: ReactNode; title: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog aria-label={title} ref={dialog} onCancel={close}>
      <div className="fin-row">
        <h2>{title}</h2>
        <button onClick={close} aria-label="Fermer">
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
function Info({ fields }: { fields: Record<string, string | number | undefined> }) {
  return (
    <dl>
      {Object.entries(fields).map(
        ([k, v]) =>
          v !== undefined && (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ),
      )}
    </dl>
  )
}
function List<T extends { id: string }>({ items, row }: { items: T[]; row: (r: T) => ReactNode }) {
  const [page, set] = useState(0)
  const last = Math.max(0, Math.ceil(items.length / 10) - 1),
    index = Math.min(page, last)
  if (!items.length) return <p className="fin-empty">Aucun mouvement disponible pour cette sélection.</p>
  return (
    <div className="fin-panel">
      {items.slice(index * 10, index * 10 + 10).map((r) => (
        <div className="fin-line" key={r.id}>
          {row(r)}
        </div>
      ))}
      {last > 0 && (
        <div className="fin-pages fin-row">
          <button disabled={!index} onClick={() => set(index - 1)}>
            Précédent
          </button>
          {index + 1} / {last + 1}
          <button disabled={index === last} onClick={() => set(index + 1)}>
            Suivant
          </button>
        </div>
      )}
    </div>
  )
}
function Tag({ text }: { text: string }) {
  return <span className={'tag s' + statuses.indexOf(text)}>{text}</span>
}
export function Movements({ data, hidden, stale }: Props) {
  const [q, search] = useState(''),
    [kind, type] = useState(''),
    [event, choose] = useState(''),
    [from, start] = useState(''),
    [until, end] = useState(''),
    [direction, sort] = useState(-1),
    [selected, select] = useState('')
  const rows = data.entries
    .filter((r) => {
      const day = new Date(r.date).toISOString().slice(0, 10)
      return (
        (!kind || r.type === kind) &&
        (!event || event === r.eventId) &&
        (!from || day >= from) &&
        (!until || day <= until) &&
        [r.id, r.type, r.event].some((v) =>
          v?.toLocaleLowerCase().includes(q.trim().toLocaleLowerCase()),
        )
      )
    })
    .sort((a, b) => direction * (Date.parse(a.date) - Date.parse(b.date)))
  const detail = rows.find((r) => r.id === selected)
  const events = new Map(data.entries.filter((r) => r.eventId).map((r) => [r.eventId, r.event]))
  function download(excel: boolean) {
    if (
      stale ||
      hidden ||
      !rows.length ||
      !confirm('Cet export contient les montants réels des opérations filtrées. Continuer ?')
    )
      return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([statement(rows, excel)], {
        type: excel ? 'application/vnd.ms-excel' : 'text/csv;charset=utf-8',
      }),
    )
    link.download = 'looga-transactions.' + (excel ? 'xml' : 'csv')
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }
  return (
    <section>
      <h2>Transactions</h2>
      <div className="fin-tools">
        <input
          type="search"
          aria-label="Recherche"
          placeholder="Événement, référence, transaction"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Événement" value={event} onChange={(e) => choose(e.target.value)}>
          <option value="">Tous les événements</option>
          {Array.from(events, ([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
        <select aria-label="Type" value={kind} onChange={(e) => type(e.target.value)}>
          <option value="">Tous les types</option>
          {['Vente', 'Reversement', 'Remboursement'].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Tri" value={direction} onChange={(e) => sort(Number(e.target.value))}>
          <option value="-1">Plus récentes</option>
          <option value="1">Plus anciennes</option>
        </select>
        <label>
          Du
          <input type="date" value={from} max={until} onChange={(e) => start(e.target.value)} />
        </label>
        <label>
          Au
          <input type="date" min={from} value={until} onChange={(e) => end(e.target.value)} />
        </label>
      </div>
      <div className="fin-row">
        <p>{rows.length} mouvement(s) · Heure d’Abidjan</p>
        <div className="fin-actions">
          {['CSV', 'Excel'].map((name, i) => (
            <button
              key={name}
              disabled={hidden || stale || !rows.length}
              onClick={() => download(i === 1)}
            >
              Exporter {name}
            </button>
          ))}
        </div>
      </div>
      {hidden && <p>Affiche les montants pour exporter les transactions.</p>}
      <List
        key={JSON.stringify([kind, q, event, from, until, direction])}
        items={rows}
        row={(r: Entry) => (
          <>
            <button onClick={() => select(r.id)}>
              <span>
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  style={{ display: 'inline-block', verticalAlign: 'middle' }}
                >
                  <path
                    d={
                      r.type === 'Vente'
                        ? 'M18 6L6 18M6 6V18H18'
                        : r.type === 'Reversement'
                          ? 'M6 18L18 6M6 6H18V18'
                          : 'M9 5L3 11L9 17M3 11H15Q21 11 21 19'
                    }
                  />
                </svg>{' '}
                {r.type} · {r.event || r.status}
              </span>
              <small>
                {when(r.date)} · {r.id}
              </small>
              <Tag text={r.status} />
            </button>
            <b className={'fin-number ' + (r.net === null ? '' : r.net > 0 ? 'positive' : 'negative')}>
              {!hidden && r.net !== null && r.net > 0 ? '+' : ''}
              {money(r.net, hidden)}
            </b>
          </>
        )}
      />
      {detail && (
        <Detail title={'Détail · ' + detail.type} close={() => select('')}>
          <Info
            fields={{
              Référence: detail.id,
              Événement: detail.event,
              Billets: detail.quantity,
              'Montant brut': detail.gross === undefined ? undefined : money(detail.gross, hidden),
              'Commission Looga': detail.fee === undefined ? undefined : money(detail.fee, hidden),
              'Montant net': money(detail.net, hidden),
              'Date à Abidjan': when(detail.date),
              Statut: detail.status,
            }}
          />
        </Detail>
      )}
    </section>
  )
}
export function Transfers({ data, hidden }: Props) {
  const [filter, set] = useState(''),
    [id, select] = useState('')
  const rows = data.payouts
    .filter((p) => !filter || p.status === filter)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  const p = rows.find((r) => r.id === id)
  return (
    <section>
      <h2>Reversements</h2>
      <div className="fin-grid">
        {['Retraits en cours', 'Total reversé'].map((label, i) => (
          <article key={label} className={i ? 'fin-tone-3' : 'fin-tone-4'}>
            {label}
            <strong>{money(i ? data.summary.paid : data.summary.held, hidden)}</strong>
          </article>
        ))}
      </div>
      <div className="fin-tools">
        <select aria-label="Statut" value={filter} onChange={(e) => set(e.target.value)}>
          <option value="">Tous</option>
          {statuses.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        Historique en lecture seule
      </div>
      <List
        key={filter}
        items={rows}
        row={(r: Transfer) => (
          <>
            <button onClick={() => select(r.id)}>
              {r.method} · {r.mask}
              <small>
                {when(r.date)} · {r.id}
              </small>
              <Tag text={r.status} />
            </button>
            <strong>{money(r.amount, hidden)}</strong>
          </>
        )}
      />
      {p && (
        <Detail title="Détail du reversement" close={() => select('')}>
          <Info
            fields={{
              Référence: p.id,
              Opérateur: p.method,
              Compte: p.mask,
              Montant: money(p.amount, hidden),
              'Date à Abidjan': when(p.date),
              Statut: p.status,
              Motif: p.status === 'Refusé' ? p.reason || 'Motif public indisponible' : undefined,
            }}
          />
          {p.status === 'Incertain' && <p>Transfert à vérifier. Les fonds restent réservés.</p>}
          <p>Annulation, notifications et justificatifs indisponibles.</p>
        </Detail>
      )}
    </section>
  )
}
