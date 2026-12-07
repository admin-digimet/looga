import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewCommandCenterPreview } from '@/lib/events/command-center/preview-access'
import { listCommandScenarios } from '@/lib/events/command-center/fixtures'
import { navigationScenario } from '@/lib/events/command-center/navigation'
import { demoProvider } from '@/lib/events/demo-provider'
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
  const unknown = demoProvider.load('S05')
  if(unknown.kind==='ready') {
    const data={...unknown.data,events:unknown.data.events.map((event,index)=>index===0?{...event,endsAt:null}:event)}
    scenarios.push(navigationScenario('date-error','Dates à vérifier (simulation)',commandSnapshot({kind:'ready',data})))
  }

  return (
    <main className="cc-preview">
      <header className="cc-preview-brand">
        <p className="cc-preview-logo">looga<span>.</span> <small>ORGANIZER</small></p>
        <p className="cc-preview-label">MODE DÉMONSTRATION LOCAL · CC04.05</p>
      </header>
      <section className="cc-preview-panel" aria-labelledby="cc-preview-title">
        <p className="cc-preview-kicker">ESPACE ORGANISATEUR</p>
        <h1 id="cc-preview-title">Command Center hybride</h1>
        <p>En-tête événement · navigation hybride.</p>
        <p className="cc-preview-note">Aucune donnée réelle. Les contenus détaillés seront intégrés dans les prochains lots.</p>
      </section>
      <HybridTabs scenarios={scenarios}/>
    </main>
  )
}
