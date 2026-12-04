'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { apiLogin } from '@/lib/api/auth'
import './login.css'

type IconName = 'calendar' | 'ticket' | 'wallet' | 'mail' | 'lock' | 'eye' | 'eye-off' | 'help' | 'alert'
function LoginIcon({ name }: { name: IconName }) {
  const paths: Record<IconName, string> = {
    calendar: 'M8 2v4m8-4v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2m9 9h4m-2-2v4',
    ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5Zm11 0v3m0 3v2m0 3v3',
    wallet: 'M20 8V5H5a2 2 0 0 0-2 2v12h17v-4m-4-7h6v7h-6a3.5 3.5 0 0 1 0-7Z',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
    lock: 'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4',
    eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    'eye-off': 'M3 3l18 18M10 5a10 10 0 0 1 2 0c6 0 10 7 10 7a18 18 0 0 1-3 4M6 6a20 20 0 0 0-4 6s4 7 10 7a10 10 0 0 0 4-1',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM9 9a3 3 0 1 1 4 3v2m-1 3h.01',
    alert: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 7v6m0 4h.01',
  }
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
const features: { icon: IconName; title: string; description: string }[] = [
  { icon: 'calendar', title: 'Crée tes événements', description: 'De l’idée à la publication.' },
  { icon: 'ticket', title: 'Pilote ta billetterie', description: 'Suis tes ventes et tes participants.' },
  { icon: 'wallet', title: 'Maîtrise tes revenus', description: 'Gère ton portefeuille en toute simplicité.' },
]
type LoginError = 'credentials' | 'restricted' | 'unavailable'
const messages: Record<LoginError, { title: string; detail: string }> = {
  credentials: { title: 'Connexion impossible', detail: 'Email ou mot de passe incorrect. Vérifie tes identifiants et réessaie.' },
  restricted: { title: 'Accès à ton espace indisponible', detail: 'Contacte le support Looga pour obtenir de l’aide.' },
  unavailable: { title: 'Impossible de se connecter', detail: 'Vérifie ta connexion Internet et réessaie.' },
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<LoginError | null>(null)
  const [loading, setLoading] = useState(false)
  const submitting = useRef(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitting.current) return
    submitting.current = true
    setError(null)
    setLoading(true)
    setShowPassword(false)
    let navigating = false
    try {
      const data = await apiLogin(email, password)
      if (data.user.role !== 'organizer' || !data.organizer) {
        setError('restricted')
        return
      }
      // Keep the existing role check and server-session handoff.
      const supabase = createClient()
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: data.token,
        refresh_token: data.refresh_token,
      })
      if (sessionError) {
        setError('unavailable')
        return
      }
      router.push('/')
      router.refresh()
      navigating = true
    } catch (err) {
      const e = err as Error & { status?: number }
      if (e.status === 403) setError('restricted')
      else if (e.status === 401 || e.status === 400) setError('credentials')
      else setError('unavailable')
    } finally {
      if (!navigating) {
        submitting.current = false
        setLoading(false)
      }
    }
  }

  return (
    <main className="ol-login">
      <aside className="ol-brand" aria-label="Looga Organizer">
        <div className="ol-logo"><span>looga<span className="ol-dot">.</span></span><small>ORGANIZER</small></div>
        <div className="ol-brand-content">
          <p className="ol-slogan">TOUT POUR<br/><span>TES ÉVÉNEMENTS.</span></p>
          <ul className="ol-features">
            {features.map(feature => <li key={feature.icon}><span className="ol-feature-icon"><LoginIcon name={feature.icon}/></span><div><strong>{feature.title}</strong><p>{feature.description}</p></div></li>)}
          </ul>
        </div>
        <p className="ol-brand-footer">LOOGA · ESPACE PROFESSIONNEL</p>
      </aside>
      <section className="ol-main" aria-labelledby="ol-heading">
        <div className="ol-content">
          <header className="ol-heading">
            <p className="ol-kicker">ESPACE ORGANISATEUR</p>
            <h1 id="ol-heading">Bon retour.</h1>
            <p>Retrouve ton espace organisateur.</p>
          </header>
          {error && <div className="ol-alert" role="alert"><LoginIcon name="alert"/><div><strong>{messages[error].title}</strong><p>{messages[error].detail}</p></div></div>}
          <form onSubmit={handleSubmit} className="ol-form" aria-busy={loading}>
            <div className="ol-field">
              <label htmlFor="ol-email">Adresse email</label>
              <div className="ol-input"><LoginIcon name="mail"/><input id="ol-email" name="email" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} placeholder="ton@email.com" value={email} onChange={e=>{setEmail(e.target.value);setError(null)}} required disabled={loading}/></div>
            </div>
            <div className="ol-field">
              <label htmlFor="ol-password">Mot de passe</label>
              <div className="ol-input"><LoginIcon name="lock"/><input id="ol-password" name="password" type={showPassword?'text':'password'} autoComplete="current-password" placeholder="••••••••" value={password} onChange={e=>{setPassword(e.target.value);setError(null)}} required disabled={loading}/><button type="button" className="ol-eye" aria-label={showPassword?'Masquer le mot de passe':'Afficher le mot de passe'} disabled={loading} onClick={()=>setShowPassword(v=>!v)}><LoginIcon name={showPassword?'eye-off':'eye'}/></button></div>
              <p className="ol-recovery"><span>Mot de passe oublié ?</span><small>Récupération bientôt disponible.</small></p>
            </div>
            <button type="submit" className="ol-submit" disabled={loading}>{loading?<><span className="ol-spinner" aria-hidden="true"/>Connexion en cours…</>:'Se connecter'}</button>
          </form>
          <p className="ol-register">Pas encore de compte ? <Link href="/register">S’inscrire</Link></p>
          <div className="ol-support"><LoginIcon name="help"/><div><strong>Un problème de connexion ?</strong><p>Le contact du support Looga sera disponible prochainement.</p></div></div>
        </div>
      </section>
    </main>
  )
}
