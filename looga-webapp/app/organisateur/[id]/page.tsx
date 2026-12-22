import { cache } from 'react'
import { notFound } from 'next/navigation'
import { PublicHeader } from '@/components/PublicHeader'
import { organization } from '@/lib/api/organization'
import { fetchEventRows, hydrateEventStudios } from '@/lib/api/event-studio'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants'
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
    select: 'studio_content,id,title,event_date,event_time,start_at,end_at,timezone,status,image_url',
    and: '(' + publicActiveFilter(now) + ')',
    order: 'event_date.asc,event_time.asc',
  })
  const response=await fetchEventRows(SUPABASE_URL+'/rest/v1/events?'+paramsEvents,{
    headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY},cache:'no-store',
  })
  if(!response.ok)throw new Error('Événements indisponibles.')
  const rows: Upcoming[] = (await hydrateEventStudios(await response.json())).map((r:any)=>({...r,image:r.__studio?.coverUrl||r.image_url}))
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
