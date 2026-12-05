import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewRegisterPreview } from '@/lib/register/preview-access'
import { initialRegisterState } from '@/lib/register/model'
import type { RegisterStage } from '@/lib/register/types'
import './register-preview.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Prévisualisation inscription — Looga Organizer',
  robots: { index: false, follow: false },
}

export default async function RegisterPreviewPage() {
  // Defense in depth: even if the proxy is bypassed, the page is gated.
  const requestHeaders = await headers()
  const host = requestHeaders.get('host') ?? ''
  let hostname: string | undefined
  try {
    if (host) hostname = new URL('http://' + host).hostname
  } catch { /* fail closed */ }
  if (!canViewRegisterPreview({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.LOOGA_REGISTER_PREVIEW,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  }, hostname)) notFound()

  const { stage } = initialRegisterState()
  const steps: { key: RegisterStage; label: string }[] = [
    { key: 'profile', label: 'Profil' },
    { key: 'organization', label: 'Organisation' },
    { key: 'security', label: 'Sécurité' },
  ]
  const activeIndex = steps.findIndex(step => step.key === stage)

  return (
    <main className="or-register-preview">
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
      <section className="or-main" aria-labelledby="or-register-title">
        <div className="or-content">
          <header className="or-heading">
            <p className="or-kicker">ESPACE ORGANISATEUR</p>
            <h1 id="or-register-title">Rejoins Looga.</h1>
            <p>Crée ton compte organisateur.</p>
          </header>
          <ol className="or-steps" aria-label="Étapes de l’inscription">
            {steps.map((step, index) => (
              <li key={step.key} aria-current={index === activeIndex ? 'step' : undefined} data-complete={index < activeIndex ? 'true' : undefined}>
                <span className="or-step-number" aria-hidden="true">{index < activeIndex ? '✓' : index + 1}</span>
                <span>{step.label}</span>
              </li>
            ))}
          </ol>
          <section className="or-stage-slot" aria-labelledby="or-stage-title">
            <span className="or-slot-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 21v-2a7.5 7.5 0 0 1 15 0v2"/></svg>
            </span>
            <h2 id="or-stage-title">Tes informations personnelles</h2>
            <p>Les champs seront intégrés au prochain lot.</p>
            <p className="or-local-note">Prévisualisation locale — aucun compte créé.</p>
          </section>
          <div className="or-actions">
            <button type="button" className="or-continue" disabled aria-describedby="or-action-note">
              Continuer <span aria-hidden="true">→</span>
            </button>
            <p id="or-action-note">Disponible après intégration des champs du profil.</p>
          </div>
          <p className="or-login-link">Déjà un compte ? <a href="/login">Se connecter</a></p>
        </div>
      </section>
    </main>
  )
}
