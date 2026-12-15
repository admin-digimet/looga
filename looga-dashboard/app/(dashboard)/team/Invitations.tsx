'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
type Invite = {
  id: string
  version: number
  name: string
  email: string
  status: 'pending' | 'accepted' | 'expired' | 'cancelled'
  expires_at: string
  sent_at: string | null
  delivery: 'not_sent' | 'unknown' | 'sent' | 'failed'
}
const statuses = {
  pending: 'En attente',
  accepted: 'Acceptée',
  expired: 'Expirée',
  cancelled: 'Annulée',
}
const deliveries = {
  not_sent: 'Non envoyée',
  unknown: 'Livraison incertaine',
  sent: 'Envoi accepté par le service',
  failed: 'Échec de l’envoi',
}
export default function Invitations({
  open,
  close,
  refresh,
}: {
  open: boolean
  close: () => void
  refresh: () => void
}) {
  const [rows, setRows] = useState<Invite[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [loaded, setLoaded] = useState(false)
  const modal = useRef<HTMLDialogElement>(null),
    lock = useRef(false),
    retry = useRef<{ payload: string; key: string } | null>(null),
    revision = useRef(0)
  const load = useCallback(async () => {
    const current = ++revision.current
    try {
      const response = await fetch('/api/team/invitations', { cache: 'no-store' })
      const data = await response.json()
      if (!response.ok || !Array.isArray(data?.invitations)) throw Error()
      if (current === revision.current) {
        setRows(data.invitations)
        setLoaded(true)
      }
    } catch {
      if (current === revision.current) {
        setRows([])
        setLoaded(false)
        setError('Invitations indisponibles.')
      }
    }
  }, [])
  useEffect(() => {
    void load()
    return () => {
      revision.current++
    }
  }, [load])
  useEffect(() => {
    if (open) {
      setError('')
      setMessage('')
      modal.current?.showModal()
    } else modal.current?.close()
  }, [open])
  async function act(body: {
    action: string
    id?: string
    version?: number
    name?: FormDataEntryValue | null
    email?: FormDataEntryValue | null
  }) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const payload = JSON.stringify(body.action === 'cancel' ? { id: body.id, version: body.version } : body)
      if (retry.current?.payload !== payload) retry.current = { payload, key: crypto.randomUUID() }
      const response = await fetch('/api/team/invitations', {
        method: body.action === 'cancel' ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': retry.current.key },
        body: payload,
      })
      const result = await response.json()
      if (!response.ok || (body.action === 'cancel' ? result.status !== 'cancelled' : !result.ok)) {
        setError(result.error || 'Impossible de confirmer cette action.')
        return
      }
      retry.current = null
      setMessage(
        body.action === 'cancel'
          ? 'Invitation annulée.'
          : result.replay
            ? 'Demande déjà prise en compte.'
            : result.delivery === 'not_sent'
              ? 'Invitation enregistrée. Aucun e-mail envoyé.'
              : result.delivery === 'sent'
                ? 'Envoi accepté par le service de messagerie.'
                : result.delivery === 'failed'
                  ? 'Échec de l’envoi.'
                  : 'Livraison incertaine. Vérifie avant de renvoyer.',
      )
      close()
    } catch {
      setError('Action non confirmée. Vérifie la liste avant de réessayer.')
    } finally {
      await load()
      setBusy(false)
      lock.current = false
    }
  }
  return (
    <section aria-label="Invitations" className="lt-card my-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">Invitations</h3>
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={() => {
            setError('')
            void load()
            refresh()
          }}
        >
          Actualiser
        </button>
      </div>
      {!open && error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      {message && <p role="status">{message}</p>}
      {loaded && !rows.length && <p className="lt-muted">Aucune invitation.</p>}
      {rows.length >= 500 && <p>500 invitations les plus récentes affichées.</p>}
      {rows.map((row) => (
        <article
          key={row.id}
          className="flex flex-wrap items-center justify-between gap-3 border-t border-base-300 py-3"
        >
          <div className="min-w-0 break-all">
            <strong>{row.name}</strong>
            <p>{row.email}</p>
            <p className="text-sm">
              {statuses[row.status]}
              {row.sent_at && <> · Envoi le {new Date(row.sent_at).toLocaleString('fr-FR')}</>}
              {['pending', 'expired'].includes(row.status) && (
                <>
                  {' '}
                  · {deliveries[row.delivery]} · Expire le{' '}
                  {new Date(row.expires_at).toLocaleString('fr-FR')}
                </>
              )}
            </p>
          </div>
          {['pending', 'expired'].includes(row.status) && (
            <div className="flex flex-wrap gap-2">
              {['resend', 'cancel'].map((action) => (
                <button
                  key={action}
                  type="button"
                  className="btn btn-sm"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        (action === 'resend'
                          ? 'Remplacer le lien envoyé à '
                          : 'Annuler l’invitation de ') +
                          row.email +
                          ' ?',
                      )
                    )
                      void act({
                        action,
                        id: row.id,
                        version: row.version,
                        name: row.name,
                        email: row.email,
                      })
                  }}
                >
                  {action === 'resend' ? 'Renvoyer' : 'Annuler l’invitation'}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
      {open && (
        <dialog
          ref={modal}
          className="modal lt-modal"
          aria-labelledby="invite-title"
          onCancel={(e) => {
            e.preventDefault()
            if (!busy) close()
          }}
        >
          <div className="modal-box lt-modal-box">
            <h3 className="font-heading text-lg font-bold" id="invite-title">
              Inviter un agent
            </h3>
            <p className="lt-muted my-3">
              Le destinataire choisit son mot de passe. Le lien est valable 48 heures. Après activation,
              affecte l’agent à un événement pour autoriser le contrôle.
            </p>
            <form
              className="flex flex-col gap-4"
              onSubmit={(e) => {
                e.preventDefault()
                const form = new FormData(e.currentTarget)
                void act({ action: 'create', name: form.get('name'), email: form.get('email') })
              }}
            >
              <label>
                Nom complet
                <input className="input w-full" required maxLength={120} name="name" />
              </label>
              <label>
                Email
                <input className="input w-full" required type="email" maxLength={254} name="email" />
              </label>
              {error && (
                <p role="alert" className="text-error">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button className="btn" disabled={busy} type="button" onClick={close}>
                  Annuler
                </button>
                <button className="lt-primary" disabled={busy}>
                  {busy ? 'Envoi…' : 'Envoyer l’invitation'}
                </button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </section>
  )
}
