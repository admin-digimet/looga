import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewCommandCenterPreview } from '@/lib/events/command-center/preview-access'
import { listCommandScenarios } from '@/lib/events/command-center/fixtures'
import { navigationScenario } from '@/lib/events/command-center/navigation'
import { loadFusionData } from '@/lib/events/command-center/fusion'
import { commandSnapshot } from '@/lib/events/command-center/selectors'
import HybridTabs from './HybridTabs'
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

  const scenarios = listCommandScenarios().map(s=>navigationScenario(s.id,s.label,s.snapshot))
  // Explicit synthetic date-error case; no change to the fifteen historical fixtures.
  const unknown = loadFusionData('date-error')
  scenarios.push(navigationScenario('date-error','Dates à vérifier (simulation)',commandSnapshot(unknown)))

  return (
    <main className="cc-preview">
      <header className="cc-preview-brand">
        <p className="cc-preview-logo">looga<span>.</span> <small>ORGANIZER</small></p>
        <p className="cc-preview-label">MODE DÉMONSTRATION LOCAL · RC02</p>
      </header>
      <section className="cc-preview-panel" aria-labelledby="cc-preview-title">
        <p className="cc-preview-kicker">ESPACE ORGANISATEUR</p>
        <h1 id="cc-preview-title">Command Center hybride</h1>
        <p>Command Center · fusion E14 et CC04.</p>
        <p className="cc-preview-note">Aucune donnée réelle. Contrôles et affectations exclusivement simulés.</p>
      </section>
      <HybridTabs scenarios={scenarios}/>
    </main>
  )
}
