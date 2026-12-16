'use client'
import { useEffect, useRef, useState } from 'react'
import { states, kinds, type Dossier } from '../../../../packages/event-ui/org07'
import './review.css'
type Item = Dossier & {
  name: string
  logo?: string
  city?: string
  description?: string
  history: { action: string; happened: string; reason?: string; actor: string; note?: string }[]
}
type Queue = { counts: Record<string, number> | null; total: number; rows: Item[] }
const outcomes: Record<string, string> = {
  verified: 'Valider l’organisation',
  more: 'Demander un complément',
  refused: 'Refuser la demande',
  withdrawn: 'Retirer le badge',
}
const date = (s: string) => new Date(s).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })
const labels = { ...states, withdrawn: 'Badge retiré ou identité modifiée' }
export default function Review() {
  const [queue, set] = useState<Queue>(),
    [r, show] = useState<Item>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(''),
    [state, choose] = useState('')
  const [filter, edit] = useState({ q: '', kind: '', state: '', sort: 'desc', page: 0 })
  const lock = useRef(false)
  async function request(action: string, input: object) {
    if (lock.current) return
    lock.current = true
    wait(true)
    fail('')
    try {
      const res = await fetch('/api/verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Org07': '1' },
        body: JSON.stringify({ action, ...input }),
      })
      if (!res.ok) throw Error()
      const data = await res.json()
      if (action === 'queue') set(data)
      else if (action === 'file') window.location.assign(data.url)
      else {
        show(data)
        choose('')
        if (action === 'decide') set(undefined)
      }
    } catch {
      fail('Opération impossible. Vérifie tes droits et actualise le dossier.')
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const list = (page: number) => {
    edit({ ...filter, page })
    void request('queue', { ...filter, page })
  }
  useEffect(() => {
    void request('queue', { page: 0 })
  }, [])
  return (
    <section className="reviews">
      <h1>Vérification des organisateurs</h1>
      <p>Identité uniquement · aucun effet sur les reversements</p>
      {error && <p role="alert">{error}</p>}
      <fieldset disabled={busy}>
        {!r ? (
          <>
            {queue && (
              <div className="reviewCounts">
                {Object.entries(outcomes).map(([key]) => (
                  <div key={key}>
                    <strong>{queue.counts?.[key] || 0}</strong>
                    {key === 'withdrawn' ? 'Retirés' : states[key]}
                  </div>
                ))}
                <div>
                  <strong>{queue.counts?.pending || 0}</strong>En attente
                </div>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                list(0)
              }}
            >
              <input
                aria-label="Recherche"
                placeholder="Nom ou référence"
                maxLength={120}
                value={filter.q}
                onChange={(e) => edit({ ...filter, q: e.target.value })}
              />
              <select
                aria-label="Statut"
                value={filter.state}
                onChange={(e) => edit({ ...filter, state: e.target.value })}
              >
                <option value="">Tous les statuts</option>
                {Object.entries(labels)
                  .filter(([k]) => k !== 'none')
                  .map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
              </select>
              <select
                aria-label="Type"
                value={filter.kind}
                onChange={(e) => edit({ ...filter, kind: e.target.value })}
              >
                <option value="">Tous les types</option>
                {Object.entries(kinds).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <select
                aria-label="Ordre"
                value={filter.sort}
                onChange={(e) => edit({ ...filter, sort: e.target.value })}
              >
                <option value="desc">Plus récents</option>
                <option value="asc">Plus anciens</option>
              </select>
              <button>Rechercher</button>
            </form>
            {queue?.rows.map((c) => (
              <article key={c.ref}>
                {c.logo && (
                  <img width="42" height="42" alt="" referrerPolicy="no-referrer" src={c.logo} />
                )}
                <div>
                  <h2>{c.name}</h2>
                  {kinds[c.kind]} · {states[c.state]}
                  <p>{c.ref}</p>
                  <p>
                    Soumission le {date(c.submitted)} · Mise à jour le {date(c.changed)}
                  </p>
                </div>
                <button onClick={() => request('detail', { ref: c.ref })}>Consulter</button>
              </article>
            ))}
            {queue && (
              <>
                <p>
                  {queue.total} dossier(s) · Page {filter.page + 1}
                </p>
                <button disabled={!filter.page} onClick={() => list(filter.page - 1)}>
                  Précédent
                </button>
                <button
                  disabled={15 * (filter.page + 1) >= queue.total}
                  onClick={() => list(filter.page + 1)}
                >
                  Suivant
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <button
              onClick={() => {
                show(undefined)
                list(filter.page)
              }}
            >
              ← Retour aux dossiers
            </button>
            <h2>
              {r.name} · {states[r.state]}
            </h2>
            <p>
              {kinds[r.kind]} · {r.city} · {r.ref}
            </p>
            <p>{r.description}</p>
            <h2>Justificatifs privés</h2>
            {Array.from({ length: r.count }, (_, i) => (
              <button key={i} onClick={() => request('file', { ref: r.ref, index: i + 1 })}>
                Pièce {i + 1} ↗
              </button>
            ))}
            <h2>Historique</h2>
            {r.history.map((h) => (
              <article key={h.happened}>
                {date(h.happened)} ·{' '}
                {states[h.action] ||
                  (
                    {
                      file: 'Accès à une pièce',
                      submit: 'Soumission',
                      renew: 'Renouvellement',
                    } as Record<string, string>
                  )[h.action]}{' '}
                · {h.reason} {h.note && <p>Interne · {h.note}</p>}
              </article>
            ))}
            {Object.entries(outcomes)
              .filter(([k]) =>
                r.state === 'verified' ? k === 'withdrawn' : r.state === 'pending' && k !== 'withdrawn',
              )
              .map(([k, v]) => (
                <button key={k} onClick={() => choose(k)}>
                  {v}
                </button>
              ))}
            {state && (
              <form
                key={state}
                onSubmit={(e) => {
                  e.preventDefault()
                  const f = new FormData(e.currentTarget)
                  if (confirm(outcomes[state] + ' ?'))
                    void request('decide', {
                      state,
                      ref: r.ref,
                      revision: r.revision,
                      confirm: true,
                      reason: f.get('reason') || '',
                      note: f.get('note'),
                    })
                }}
              >
                <h2>{outcomes[state]}</h2>
                {state !== 'verified' && (
                  <label>
                    Motif transmis à l’organisateur
                    <textarea required name="reason" maxLength={500} />
                  </label>
                )}
                <label>
                  Note interne confidentielle
                  <textarea name="note" maxLength={1000} />
                </label>
                <button type="button" onClick={() => choose('')}>
                  Annuler
                </button>
                <button>Confirmer la décision</button>
              </form>
            )}
          </>
        )}
      </fieldset>
      {busy && <p role="status">Chargement…</p>}
    </section>
  )
}
