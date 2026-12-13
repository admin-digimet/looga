import '../../new/event-studio.css'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import EventForm from '@/components/events/EventForm'
import type { Event } from '@/types'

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
  const {data:owner} = await supabase.from('organizers').select('id')
    .eq('id',event.organizer_id).eq('user_id',user.id).single()
  if (!owner) notFound()
  if (event.is_location_secret) {
    const {data:venue} = await supabase.from('event_private_locations')
      .select('location_name,location_address,location_url,latitude,longitude').eq('event_id',id).single()
    if (!venue) notFound()
    Object.assign(event,venue)
  }

  return (
    <div className="pro-event-studio w-full min-w-0" style={{ fontFamily: 'var(--font-dm-sans, sans-serif)' }}>
      <EventForm mode="edit" event={event as Event} />
    </div>
  )
}
