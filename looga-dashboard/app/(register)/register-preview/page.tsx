import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewRegisterPreview } from '@/lib/register/preview-access'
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

  return (
    <main className="or-register-preview">
      <section className="or-preview-foundation" aria-labelledby="or-preview-title">
        <p className="or-preview-label">LOOGA ORGANIZER · PRÉVISUALISATION LOCALE</p>
        <h1 id="or-preview-title">Inscription — fondations</h1>
        <p>Route isolée. Le parcours d’inscription sera construit dans les lots suivants.</p>
        <p>Simulation uniquement. Aucun compte ni envoi de données réels.</p>
      </section>
    </main>
  )
}
