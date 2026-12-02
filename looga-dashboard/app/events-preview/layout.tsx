import type { ReactNode } from 'react'
import { notFound } from 'next/navigation'
import { canViewEventsPreview } from '@/lib/events/preview-access'
import EventsPreviewShell from '@/components/events/preview/EventsPreviewShell'
import './events-preview.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Looga Pro — Événements Preview E14.04', robots: { index: false, follow: false } }

export default function EventsPreviewLayout({ children }: { children: ReactNode }) {
  if (!canViewEventsPreview({ nodeEnv: process.env.NODE_ENV, vercelEnv: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF })) notFound()
  return <EventsPreviewShell>{children}</EventsPreviewShell>
}
