'use client'
import { useState, useRef, type FormEvent } from 'react'
import { CITIES, COUNTRY } from '../../../../packages/event-ui/city-catalog'
import { kinds } from '../../../../packages/event-ui/org07'
import {
  checks,
  empty,
  issue,
  type Draft,
  type Documents,
} from '@/lib/register/live'
const labels = ['Informations personnelles', 'Organisation', 'Sécurité']
export default function Wizard({ docs }: { docs: Documents | null }) {
  const [x, set] = useState(empty),
    [step, go] = useState(0),
    [error, fail] = useState(''),
    [busy, wait] = useState(false)
  const [show, toggle] = useState({ password: false, confirm: false })
  const lock = useRef(false)
  function bind(k: keyof Draft) {
    return {
      name: k,
      value: x[k],
      disabled: busy,
      required: true,
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
      ) => {
        set({ ...x, [k]: e.target.value })
        fail('')
      },
    }
  }
  function field(
    k: keyof Draft,
    label: string,
    type = 'text',
    autoComplete = 'off',
  ) {
    return (
      <div className="or-field">
        <label htmlFor={k}>{label}</label>
        <input id={k} type={type} autoComplete={autoComplete} {...bind(k)} />
      </div>
    )
  }
  function secret(k: 'password' | 'confirm', label: string) {
    return (
      <div className="or-field">
        <label htmlFor={k}>{label}</label>
        <div className="or-secret-row">
          <input
            id={k}
            type={show[k] ? 'text' : 'password'}
            autoComplete="new-password"
            {...bind(k)}
          />
          <button
            className="or-secret-toggle"
            type="button"
            aria-pressed={show[k]}
            aria-label={(show[k] ? 'Masquer ' : 'Afficher ') + label}
            onClick={() => toggle({ ...show, [k]: !show[k] })}
          >
            {show[k] ? 'Masquer' : 'Afficher'}
          </button>
        </div>
      </div>
    )
  }
  function move(next: number) {
    fail('')
    toggle({ password: false, confirm: false })
    go(next)
    document
      .getElementById('or-register-title')
      ?.scrollIntoView({ block: 'start' })
  }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (lock.current) return
    const problem = issue(x, step, docs)
    if (problem) {
      fail(problem)
      return
    }
    if (step < 2) {
      move(step + 1)
      return
    }
    lock.current = true
    wait(true)
    fail('')
    try {
      const response = await fetch('/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(x),
      })
      const result = await response.json()
      if (response.status !== 201) {
        fail(result.message || 'Inscription non confirmée.')
        return
      }
      set({ ...empty, given: x.given.trim(), brand: x.brand.trim() })
      move(3)
    } catch {
      fail(
        'Connexion interrompue. Essaie de te connecter avant de recommencer.',
      )
    } finally {
      lock.current = false
      wait(false)
    }
  }
  if (step === 3)
    return (
      <section className="or-welcome" role="status">
        <span className="or-welcome-check">✓</span>
        <h2>Bienvenue, {x.given} !</h2>
        <p>Ton compte est créé. Ton espace {x.brand} est prêt.</p>
        <a className="or-continue" href="/">
          Accéder à Organizer →
        </a>
      </section>
    )
  const flags = checks(x.password)
  return (
    <>
      <ol className="or-steps" aria-label="Étapes de l’inscription">
        {labels.map((l, i) => (
          <li
            key={l}
            data-complete={step > i || undefined}
            aria-current={i === step ? 'step' : undefined}
          >
            <span className="or-step-number">{step > i ? '✓' : i + 1}</span>
            <span>{l}</span>
          </li>
        ))}
      </ol>
      <form className="or-profile-form" onSubmit={submit} noValidate>
        {step === 0 && (
          <>
            <div className="or-name-grid">
              {field('family', 'Nom', 'text', 'family-name')}
              {field('given', 'Prénoms', 'text', 'given-name')}
            </div>
            {field('birth', 'Date de naissance', 'date', 'bday')}
            {field('email', 'Adresse e-mail', 'email', 'email')}
            {field('phone', 'Téléphone personnel', 'tel', 'tel')}
            <p className="or-field-hint">
              Ta date de naissance et ton téléphone restent privés.
            </p>
          </>
        )}
        {step === 1 && (
          <>
            {field(
              'brand',
              'Nom public de l’organisation',
              'text',
              'organization',
            )}
            <div className="or-field">
              <label htmlFor="kind">Type d’organisateur</label>
              <select id="kind" {...bind('kind')}>
                <option value="">Choisir un type</option>
                {Object.entries(kinds).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="or-field">
              <label htmlFor="country">Pays</label>
              <select id="country" {...bind('country')}>
                <option value="CI">{COUNTRY}</option>
              </select>
            </div>
            <div className="or-field">
              <label htmlFor="city">Ville</label>
              <select id="city" {...bind('city')}>
                <option value="">Choisir une ville</option>
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            {secret('password', 'Mot de passe')}
            <ul className="or-field-hint" aria-live="polite">
              {[
                '8 à 128 caractères',
                'Une majuscule',
                'Une minuscule',
                'Un chiffre',
                'Un caractère spécial',
              ].map((l, i) => (
                <li key={l} style={{ color: flags[i] ? '#176348' : undefined }}>
                  {flags[i] ? '✓' : '○'} {l}
                </li>
              ))}
            </ul>
            {secret('confirm', 'Confirmation du mot de passe')}
            {docs && (
              <label className="or-consent">
                <input
                  type="checkbox"
                  required
                  disabled={busy}
                  checked={!!x.consent}
                  onChange={(e) =>
                    set({
                      ...x,
                      consent: e.target.checked
                        ? JSON.stringify([docs.terms, docs.privacy])
                        : '',
                    })
                  }
                />
                J’accepte les{' '}
                <a target="_blank" rel="noreferrer" href={docs.termsUrl}>
                  conditions d’utilisation
                </a>{' '}
                et la{' '}
                <a target="_blank" rel="noreferrer" href={docs.privacyUrl}>
                  politique de confidentialité
                </a>
                .
              </label>
            )}
          </>
        )}
        <div className="or-actions">
          {error && (
            <p role="alert" className="or-form-error">
              {error}
            </p>
          )}
          <button className="or-continue" disabled={busy} type="submit">
            {busy
              ? 'Création en cours…'
              : step === 2
                ? 'Créer mon compte'
                : 'Continuer'}{' '}
            →
          </button>
          {step > 0 && (
            <button
              className="or-back"
              disabled={busy}
              type="button"
              onClick={() => move(step - 1)}
            >
              ← Précédent
            </button>
          )}
        </div>
      </form>
      <p className="or-login-link">
        Déjà un compte ? <a href="/login">Se connecter</a>
      </p>
    </>
  )
}
