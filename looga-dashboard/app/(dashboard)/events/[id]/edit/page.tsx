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

  return (
    <div className="pro-event-studio w-full min-w-0" style={{ fontFamily: 'var(--font-dm-sans, sans-serif)' }}>
      <EventForm mode="edit" event={event as Event} />
    </div>
  )
}
