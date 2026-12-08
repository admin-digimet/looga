import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewTeamPreview } from '@/lib/team/preview-access'
import './team.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Mon équipe — Prévisualisation Looga Organizer',
  robots: { index: false, follow: false },
}

export default async function TeamPreviewPage() {
  const requestHeaders = await headers()
  const host = requestHeaders.get('host')
  let hostname: string | undefined
  try {
    if (host) hostname = new URL('http://' + host).hostname
  } catch { /* fail closed */ }
  if (!canViewTeamPreview({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.LOOGA_TEAM_PREVIEW,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  }, hostname, host)) notFound()

  return (
    <main className="team-preview" aria-labelledby="team-preview-title">
      <header className="team-preview-brand">
        <p className="team-preview-logo">looga<span>.</span> <small>ORGANIZER</small></p>
        <p className="team-preview-label">MODE DÉMONSTRATION LOCAL · T02.01</p>
      </header>
      <section className="team-preview-panel">
        <p className="team-preview-kicker">GESTION OPÉRATIONNELLE</p>
        <h1 id="team-preview-title">Mon équipe</h1>
        <p>Gérez vos agents, leurs affectations et leur activité de contrôle.</p>
        <p className="team-preview-note">Fondations techniques uniquement. Aucune donnée réelle, aucune opération métier.</p>
      </section>
    </main>
  )
}
