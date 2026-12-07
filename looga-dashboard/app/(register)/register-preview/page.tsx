import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewRegisterPreview } from '@/lib/register/preview-access'
import { initialRegisterState } from '@/lib/register/model'
import type { RegisterStage } from '@/lib/register/types'
import ProfileStep from './ProfileStep'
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
          <ProfileStep />
          <p className="or-login-link">Déjà un compte ? <a href="/login">Se connecter</a></p>
        </div>
      </section>
    </main>
  )
}
