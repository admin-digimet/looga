import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { canViewTeamPreview } from '@/lib/team/preview-access'
import TeamWorkspace from '@/components/team/TeamWorkspace'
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

  return <TeamWorkspace />
}
