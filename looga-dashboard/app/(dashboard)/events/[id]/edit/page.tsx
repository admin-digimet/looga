import '../../new/event-studio.css'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import EventForm from '@/components/events/EventForm'
import type { Event } from '@/types'
import { readStudioView } from '@/lib/events/studio-read'
import { eventHasEnded } from '../../../../../../packages/event-time'

type Params = { params: Promise<{ id: string }> }

export default async function EditEventPage({ params }: Params) {
  const { id } = await params
  const supabase = await createClient()

  const { data: event } = await supabase
    .from('events')
    .select('*, ticket_types(*)')
    .eq('id', id)
    .single()

  if (!event) notFound()
  const {data:{user}} = await supabase.auth.getUser()
  if (!user) notFound()
  const {data:owner} = await supabase.from('organizers').select('id,name')
    .eq('id',event.organizer_id).eq('user_id',user.id).single()
  if (!owner) notFound()
  if (['cancelled','past','completed'].includes(event.status) || (event.status!=='draft' && eventHasEnded(event)))
    return <div className="card bg-base-200 p-6"><h1 className="text-xl font-bold">Événement en lecture seule</h1><p>Les événements terminés ou annulés ne peuvent plus être modifiés.</p><a className="link" href={'/events/'+id}>Consulter l’événement</a></div>
  if (event.is_location_secret) {
    const {data:venue} = await supabase.from('event_private_locations')
      .select('location_name,location_address,location_url,latitude,longitude').eq('event_id',id).single()
    if (!venue) notFound()
    Object.assign(event,venue)
  }
  const studio = await readStudioView(event.studio_content as Parameters<typeof readStudioView>[0])
  const {data:stats,error:statsError}=await supabase.rpc('org10_admin_stats',{p_event_id:id})

  return (
    <div className="pro-event-studio w-full min-w-0" style={{ fontFamily: 'var(--font-dm-sans, sans-serif)' }}>
      <EventForm mode="edit" event={event as Event} studio={studio} organizerName={owner.name} ticketStats={statsError?null:stats} />
    </div>
  )
}
