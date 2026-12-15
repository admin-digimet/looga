'use client'
import { useEffect, useRef, useState } from 'react'
import { strongPassword } from '@/lib/team/password'

type Identity = { name: string; email: string; organization: string }
export default function Activate() {
  const token = useRef(''),
    lock = useRef(false)
  const [identity, setIdentity] = useState<Identity | null>(null),
    [error, setError] = useState(''),
    [signup, setSignup] = useState(true),
    [registered, setRegistered] = useState(false),
    [busy, setBusy] = useState(false),
    [done, setDone] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    if (location.hash) {
      token.current = location.hash.slice(1)
      history.replaceState(null, '', location.pathname)
    }
    if (!/^[a-f0-9]{64}$/.test(token.current)) {
      setError('Lien incomplet. Rouvre le lien depuis ton e-mail.')
      return
    }
    void fetch('/auth/agent/activate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'inspect', token: token.current }),
      signal: controller.signal,
    })
      .then(async (r) => {
        const data = await r.json()
        if (!controller.signal.aborted) {
          if (r.ok && data.email) setIdentity(data)
          else setError(data.error || 'Invitation indisponible.')
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError('Vérification impossible. Rouvre le lien depuis ton e-mail.')
      })
    return () => controller.abort()
  }, [])
  return (
    <main className="min-h-screen bg-base-200 flex items-center justify-center p-4">
      <section className="bg-base-100 rounded-2xl shadow p-6 max-w-md w-full min-w-0">
        <p className="text-sm font-bold">Looga Scan</p>
        <h1 className="font-heading text-2xl font-bold my-4">
          {done ? 'Compte rattaché' : 'Invitation agent'}
        </h1>
        {done ? (
          <p role="status">
            Connecte-toi à Looga Scan avec ton adresse et ton mot de passe. Seuls les événements que ton
            organisateur t’affecte seront accessibles.
          </p>
        ) : identity ? (
          <form
            key={String(signup)}
            className="grid gap-4 min-w-0"
            onSubmit={async (e) => {
              e.preventDefault()
              if (lock.current) return
              const form = e.currentTarget,
                values = new FormData(form),
                password = values.get('password')
              form.reset()
              if (signup && (!strongPassword(password) || values.get('confirm') !== password)) {
                setError('Vérifie le format et la confirmation du mot de passe.')
                return
              }
              setError('')
              lock.current = true
              setBusy(true)
              try {
                const r = await fetch('/auth/agent/activate', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    action: signup ? 'signup' : 'accept',
                    token: token.current,
                    email: identity.email,
                    password,
                  }),
                })
                const data = await r.json()
                if (!r.ok) {
                  setError(data.error || 'Activation indisponible.')
                  return
                }
                if (data.registered) {
                  setRegistered(true)
                  setSignup(false)
                  return
                }
                if (!data.ok) throw Error()
                token.current = ''
                setDone(true)
                setIdentity(null)
              } catch {
                setError('Réponse perdue. Vérifie ton compte avant de réessayer.')
              } finally {
                lock.current = false
                setBusy(false)
              }
            }}
          >
            <div className="break-all">
              <strong>{identity.organization}</strong>
              <p>{identity.name}</p>
              <p>{identity.email}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {[true, false].map((mode) => (
                <button
                  key={String(mode)}
                  type="button"
                  disabled={busy}
                  aria-pressed={signup === mode}
                  className={'btn btn-sm ' + (signup === mode ? 'btn-neutral' : '')}
                  onClick={() => {
                    setSignup(mode)
                    setError('')
                  }}
                >
                  {mode ? 'Créer un compte' : 'Connexion'}
                </button>
              ))}
            </div>
            {registered && !signup && (
              <p role="status">
                Si tu viens de créer ton compte, confirme ton adresse depuis le message reçu, puis
                reviens ici. Si tu avais déjà un compte, utilise son mot de passe.
              </p>
            )}
            {signup && (
              <p>
                Au moins 8 caractères avec majuscule, minuscule, chiffre et symbole. Maximum 72 octets.
              </p>
            )}
            <label>
              Mot de passe
              <input
                className="input w-full"
                name="password"
                required
                type="password"
                autoComplete={signup ? 'new-password' : 'current-password'}
              />
            </label>
            {signup && (
              <label>
                Confirmer le mot de passe
                <input
                  className="input w-full"
                  name="confirm"
                  required
                  type="password"
                  autoComplete="new-password"
                />
              </label>
            )}
            <button className="btn btn-primary h-auto py-3" disabled={busy}>
              {signup ? 'Créer mon compte' : 'Se connecter et accepter'}
            </button>
          </form>
        ) : (
          !error && <p>Vérification de l’invitation…</p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-error">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
