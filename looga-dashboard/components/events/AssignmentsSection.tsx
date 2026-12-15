'use client'
import { useState, useEffect, useRef } from 'react'
type Period = { start: string; end: string }
type Pair = { agent: string; event: string }
const labels = { scheduled: 'Programmée', active: 'Active', expired: 'Expirée', suspended: 'Suspendue' }
type Link = Pair & Period & { revision: string; state: keyof typeof labels }
type Board = {
  events: (Period & { id: string; title: string; timezone: string; eligible: boolean })[]
  agents: { id: string; name: string; active: boolean }[]
  links: Link[]
  history: { id: number; at_time: string; kind: string; change: Pair & { size: number } }[]
}
const endpoint = '/api/team/assignments'
const utc = (s: string) => (s ? new Date(s).toISOString().slice(0, 16) : '')
const stamp = (s: string) => utc(s).replace('T', ' ')
export default function AssignmentsSection({
  eventId,
  readOnly = false,
  refresh,
}: {
  eventId?: string
  readOnly?: boolean
  refresh?: () => void
}) {
  const [open, setOpen] = useState(!!eventId),
    [board, setBoard] = useState<Board>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const [edit, setEdit] = useState<Link>(),
    [form, setForm] = useState(false),
    [picked, setPicked] = useState<string[]>([])
  const lock = useRef(false)
  function reset() {
    setPicked([])
    setForm(false)
    setEdit(undefined)
  }
  async function load() {
    setBusy(true)
    setError('')
    reset()
    try {
      const r = await fetch(endpoint, { cache: 'no-store' })
      if (!r.ok) throw Error()
      setBoard(await r.json())
    } catch {
      setBoard(undefined)
      setError('Affectations indisponibles. Vérifie ta session et réessaie.')
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    if (open) void load()
  }, [open, eventId])
  const events = board?.events.filter((e) => !eventId || e.id === eventId) ?? []
  const agents = board?.agents ?? []
  const links = board?.links.filter((l) => !eventId || l.event === eventId) ?? []
  const name = (l: Pair) =>
    (agents.find((a) => a.id === l.agent)?.name ?? 'Ancien agent') +
    ' · ' +
    (events.find((e) => e.id === l.event)?.title ?? 'Ancien événement')
  async function change(operation: 'create' | 'edit' | 'remove', items: (Pair & { revision?: string; start?: string | null; end?: string | null })[]) {
    if (lock.current || busy) return
    if (!items.length || items.length > 100) {
      setError('Sélectionne entre 1 et 100 affectations.')
      return
    }
    const verb = operation === 'remove' ? 'Retirer' : operation === 'edit' ? 'Modifier' : 'Créer'
    if (
      !window.confirm(
        verb +
          ' ' +
          items.length +
          ' affectation(s) ?\n' +
          items.slice(0, 6).map(name).join('\n') +
          (items.length > 6 ? '\n…' : '') +
          '\nLes agents concernés devront se reconnecter à Scan.',
      )
    )
      return
    lock.current = true
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, items }),
      })
      const result = await res.json()
      if (!res.ok || !result.ok) {
        setError(result.error || 'Action refusée. Actualise la liste.')
        return
      }
      setNotice(
        result.count +
          ' affectation(s) ' +
          (operation === 'remove' ? 'retirée(s).' : operation === 'edit' ? 'modifiée(s).' : 'créée(s).'),
      )
      await load()
      refresh?.()
    } catch {
      setError('Réponse perdue. Actualise la liste avant de réessayer.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function remove(rows: Link[]) {
    void change(
      'remove',
      rows.map(({ event, agent, revision }) => ({ event, agent, revision })),
    )
  }
  return (
    <section aria-label="Affectations" className="card bg-base-200 border border-base-300 my-4 min-w-0">
      <div className="card-body gap-4 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading font-bold">{eventId ? 'Scanners assignés' : 'Affectations'}</h3>
          {!eventId && (
            <button className="btn btn-outline btn-sm" disabled={busy} onClick={() => setOpen(!open)}>
              {open ? 'Fermer les affectations' : 'Gérer les affectations'}
            </button>
          )}
          {open && (
            <button
              className="btn btn-sm"
              disabled={busy}
              onClick={() => {
                setNotice('')
                void load()
              }}
            >
              Actualiser les affectations
            </button>
          )}
        </div>
        {open && (
          <>
            {busy && <p>Chargement…</p>}
            {error && (
              <p role="alert" className="text-error">
                {error}
              </p>
            )}
            {notice && <p role="status">{notice}</p>}
            {board && (
              <>
                <p className="text-xs">
                  Horaires en UTC · Fin exclusive. Actualise pour vérifier les statuts.
                </p>
                {!readOnly && !form && (
                  <button
                    className="btn btn-outline btn-sm"
                    disabled={busy}
                    onClick={() => {
                      reset()
                      setForm(true)
                    }}
                  >
                    Assigner
                  </button>
                )}
                {!readOnly && form && (
                  <form
                    key={edit?.revision ?? 'new'}
                    className="grid min-w-0 gap-3"
                    onSubmit={(ev) => {
                      ev.preventDefault()
                      const f = new FormData(ev.currentTarget)
                      const iso = (key: string) =>
                        f.get(key) ? new Date(f.get(key) + 'Z').toISOString() : null
                      const times = { start: iso('start'), end: iso('end') }
                      if (edit) {
                        void change('edit', [
                          { agent: edit.agent, event: edit.event, revision: edit.revision, ...times },
                        ])
                        return
                      }
                      const rows = f
                        .getAll('agent')
                        .flatMap((a) =>
                          (eventId ? [eventId] : f.getAll('event')).map((e) => ({
                            agent: String(a),
                            event: String(e),
                            ...times,
                          })),
                        )
                      if (
                        rows.some((r) => links.some((l) => l.agent === r.agent && l.event === r.event))
                      ) {
                        setError('Une affectation existe déjà. Modifie-la ou adapte la sélection.')
                        return
                      }
                      void change('create', rows)
                    }}
                  >
                    {edit ? (
                      <strong>{name(edit)}</strong>
                    ) : (
                      <>
                        <fieldset className="max-h-48 overflow-auto">
                          <legend>Agents actifs</legend>
                          {agents
                            .filter((a) => a.active)
                            .map((a) => (
                              <label className="flex gap-2 py-1" key={a.id}>
                                <input name="agent" type="checkbox" value={a.id} />
                                {a.name}
                              </label>
                            ))}
                        </fieldset>
                        <fieldset className="max-h-48 overflow-auto">
                          <legend>Événements éligibles</legend>
                          {events
                            .filter((e) => e.eligible)
                            .map((e) => (
                              <label key={e.id} className="flex gap-2 py-1">
                                {!eventId && <input name="event" type="checkbox" value={e.id} />}
                                {e.title} · {stamp(e.start)} – {stamp(e.end)} UTC ({e.timezone})
                              </label>
                            ))}
                        </fieldset>
                      </>
                    )}
                    <p className="text-xs">
                      Les champs vides reprennent les bornes de chaque événement. Chaque agent est
                      affecté à tous les événements sélectionnés.
                    </p>
                    {(['start', 'end'] as const).map((k) => (
                      <label key={k}>
                        {k === 'start' ? 'Début UTC' : 'Fin UTC'}
                        <input
                          className="input w-full min-w-0"
                          name={k}
                          type="datetime-local"
                          step="any"
                          defaultValue={edit ? new Date(edit[k]).toISOString().slice(0, -1) : ''}
                        />
                      </label>
                    ))}
                    <button disabled={busy} className="btn btn-primary">
                      Confirmer
                    </button>
                    <button type="button" className="btn" disabled={busy} onClick={reset}>
                      Annuler
                    </button>
                  </form>
                )}
                {!links.length && <p>Aucune affectation.</p>}
                {links.map((l) => (
                  <article
                    key={l.revision}
                    className="flex flex-wrap items-center justify-between gap-2 border-t border-base-300 py-3"
                  >
                    <div className="min-w-0 break-words">
                      <strong>{name(l)}</strong>
                      <p>
                        {labels[l.state]} · {stamp(l.start)} – {stamp(l.end)}
                      </p>
                    </div>
                    {!readOnly && !form && (
                      <div className="flex flex-wrap gap-2 items-center">
                        <input
                          type="checkbox"
                          aria-label={'Sélectionner ' + name(l)}
                          checked={picked.includes(l.revision)}
                          onChange={(e) =>
                            setPicked(
                              e.target.checked
                                ? [...picked, l.revision]
                                : picked.filter((r) => r !== l.revision),
                            )
                          }
                        />
                        <button
                          className="btn btn-sm"
                          disabled={busy}
                          onClick={() => {
                            setEdit(l)
                            setForm(true)
                          }}
                        >
                          Modifier
                        </button>
                        <button className="btn btn-sm" disabled={busy} onClick={() => remove([l])}>
                          Retirer
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {!readOnly && !form && picked.length > 0 && (
                  <button
                    className="btn btn-outline"
                    disabled={busy}
                    onClick={() => remove(links.filter((l) => picked.includes(l.revision)))}
                  >
                    Retirer la sélection ({picked.length})
                  </button>
                )}
                <details>
                  <summary>Historique récent</summary>
                  {board.history
                    .filter((h) => !eventId || h.change.event === eventId)
                    .map((h) => (
                      <p key={h.id} className="py-2">
                        {stamp(h.at_time)} · {name(h.change)} ·{' '}
                        {h.kind === 'org06_remove'
                          ? 'Révoquée'
                          : h.kind === 'org06_create'
                            ? 'Créée'
                            : 'Modifiée'}
                        {h.change.size > 1 ? ' · Lot de ' + h.change.size : ''}
                      </p>
                    ))}
                </details>
              </>
            )}
          </>
        )}
      </div>
    </section>
  )
}
