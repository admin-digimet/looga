import { cache } from 'react'
import { notFound } from 'next/navigation'
import { PublicHeader } from '@/components/PublicHeader'
import { organization, readPublic } from '@/lib/api/organization'
import { getEventLifecycle, publicActiveFilter } from '../../../../packages/event-time'
import ProfileView, { type Upcoming } from './ProfileView'
export const dynamic = 'force-dynamic'
type Props = { params: Promise<{ id: string }> }
const load = cache(organization)
export async function generateMetadata({ params }: Props) {
  const org = await load((await params).id)
  return {
    title: org ? org.name + ' · Looga' : 'Profil introuvable',
    description: org?.description?.slice(0, 150) || undefined,
  }
}
export default async function Page({ params }: Props) {
  const { id } = await params
  const org = await load(id)
  if (!org) notFound()
  const now = new Date().toISOString()
  const paramsEvents = new URLSearchParams({
    organizer_id: 'eq.' + id,
    status: 'eq.published',
    select: 'id,title,event_date,event_time,start_at,end_at,timezone,status',
    and: '(' + publicActiveFilter(now) + ')',
    order: 'event_date.asc,event_time.asc',
  })
  const rows: Upcoming[] = await readPublic('events?' + paramsEvents)
  return (
    <>
      <PublicHeader />
      <ProfileView
        org={org}
        events={rows.filter((r) => r.status === 'published' && getEventLifecycle(r, now) === 'upcoming')}
      />
    </>
  )
}
