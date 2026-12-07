'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { apiRegisterOrganizer } from '@/lib/api/auth'
import './register.css'

export default function RegisterPage() {
  const router = useRouter()
  const [form, setForm] = useState({
    name: '',
    organization_name: '',
    email: '',
    phone: '',
    description: '',
    password: '',
    confirmPassword: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.')
      return
    }
    if (form.password.length < 6) {
      setError('Le mot de passe doit comporter au moins 6 caractères.')
      return
    }

    setLoading(true)

    try {
      const data = await apiRegisterOrganizer({
        name: form.name,
        email: form.email,
        password: form.password,
        organization_name: form.organization_name,
        ...(form.phone && { phone: form.phone }),
        ...(form.description && { description: form.description }),
      })

      // Injecter la session Supabase pour que le layout SSR reste protégé
      const supabase = createClient()
      await supabase.auth.setSession({
        access_token: data.token,
        refresh_token: data.refresh_token,
      })

      router.push('/')
      router.refresh()
    } catch (err) {
      const e = err as Error
      setError(e.message ?? "Une erreur est survenue lors de l'inscription.")
      setLoading(false)
    }
  }

  return (
    <main className="or-register-live">
      <aside className="or-brand" aria-label="Looga Organizer">
        <div className="or-logo" aria-label="Looga Organizer">
          <span>looga<span className="or-dot">.</span></span>
          <small>ORGANIZER</small>
        </div>
        <div className="or-brand-content">
          <span className="or-origin">MADE IN ABIDJAN</span>
          <p className="or-slogan">ABIDJAN BOUGE.<br/><span>FAIS-LA VIBRER.</span></p>
          <p className="or-brand-description">Crée les événements qui font bouger la ville.</p>
          <ol className="or-brand-promises">
            {['Imagine ton prochain événement.', 'Rassemble ton public.', 'Fais grandir ton activité.'].map((promise, index) => (
              <li key={promise}><span aria-hidden="true">0{index + 1}</span>{promise}</li>
            ))}
          </ol>
        </div>
        <p className="or-brand-footer">LOOGA · ESPACE PROFESSIONNEL</p>
      </aside>
      <section className="or-main" aria-labelledby="or-live-register-title">
        <div className="or-content">
          <header className="or-heading">
            <p className="or-kicker">ESPACE ORGANISATEUR</p>
            <h1 id="or-live-register-title">Rejoins Looga.</h1>
            <p>Crée ton compte organisateur.</p>
          </header>
          <form onSubmit={handleSubmit} className="or-live-form" aria-label="Créer ton compte organisateur" aria-busy={loading}>
            {error && <div className="or-live-error" role="alert">{error}</div>}
            <fieldset className="or-live-group">
              <legend>Ton profil</legend>
              <label className="or-field" htmlFor="or-live-name">Nom complet
                <input id="or-live-name" name="name" type="text" placeholder="Ton nom et prénom" autoComplete="name" value={form.name} onChange={handleChange} required />
              </label>
              <label className="or-field" htmlFor="or-live-email">Adresse e-mail
                <input id="or-live-email" name="email" type="email" placeholder="ton@email.com" autoComplete="email" value={form.email} onChange={handleChange} required />
              </label>
              <label className="or-field" htmlFor="or-live-phone"><span>Téléphone <span className="or-optional">· Facultatif</span></span>
                <input id="or-live-phone" name="phone" type="tel" placeholder="+2250701020304" autoComplete="tel" value={form.phone} onChange={handleChange} />
              </label>
            </fieldset>
            <fieldset className="or-live-group">
              <legend>Ton organisation</legend>
              <label className="or-field" htmlFor="or-live-organization">Nom de l&apos;organisation
                <input id="or-live-organization" name="organization_name" type="text" placeholder="AfroEvent Productions" autoComplete="organization" value={form.organization_name} onChange={handleChange} required />
              </label>
              <label className="or-field" htmlFor="or-live-description"><span>Description <span className="or-optional">· Facultative</span></span>
                <input id="or-live-description" name="description" type="text" placeholder="Présente ton activité" value={form.description} onChange={handleChange} />
              </label>
            </fieldset>
            <fieldset className="or-live-group">
              <legend>Sécurité</legend>
              <label className="or-field" htmlFor="or-live-password">Mot de passe
                <input id="or-live-password" name="password" type="password" placeholder="Min. 6 caractères" autoComplete="new-password" value={form.password} onChange={handleChange} required />
              </label>
              <label className="or-field" htmlFor="or-live-confirm">Confirmer le mot de passe
                <input id="or-live-confirm" name="confirmPassword" type="password" placeholder="••••••••" autoComplete="new-password" value={form.confirmPassword} onChange={handleChange} required />
              </label>
            </fieldset>
            <button type="submit" className="or-continue" disabled={loading}>{loading ? 'Création du compte…' : 'Créer mon compte'}</button>
          </form>
          <p className="or-login-link">Déjà un compte ? <Link href="/login">Se connecter</Link></p>
        </div>
      </section>
    </main>
  )
}
