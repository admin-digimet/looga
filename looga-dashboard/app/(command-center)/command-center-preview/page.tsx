import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewCommandCenterPreview } from '@/lib/events/command-center/preview-access'
import './command-center.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Command Center — Prévisualisation Looga Organizer',
  robots: { index: false, follow: false },
}

export default async function CommandCenterPreviewPage() {
  const requestHeaders = await headers()
  let hostname: string | undefined
  try {
    const host = requestHeaders.get('host')
    if (host) hostname = new URL('http://' + host).hostname
  } catch { /* fail closed */ }
  if (!canViewCommandCenterPreview({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.LOOGA_COMMAND_CENTER_PREVIEW,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  }, hostname)) notFound()

  return (
    <main className="cc-preview">
      <header className="cc-preview-brand">
        <p className="cc-preview-logo">looga<span>.</span> <small>ORGANIZER</small></p>
        <p className="cc-preview-label">MODE DÉMONSTRATION LOCAL · CC04.01</p>
      </header>
      <section className="cc-preview-panel" aria-labelledby="cc-preview-title">
        <p className="cc-preview-kicker">ESPACE ORGANISATEUR</p>
        <h1 id="cc-preview-title">Command Center hybride</h1>
        <p>Fondations techniques et isolation.</p>
        <p className="cc-preview-note">Aucune donnée réelle. Les espaces de pilotage seront intégrés dans les prochains lots.</p>
      </section>
    </main>
  )
}
