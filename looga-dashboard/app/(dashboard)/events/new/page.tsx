import './event-studio.css'
import EventForm from '@/components/events/EventForm'
import { createClient } from '@/lib/supabase/server'

export default async function NewEventPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const {data:owner}=user?await supabase.from('organizers').select('name').eq('user_id',user.id).maybeSingle():{data:null}
  return (
    <div className="pro-event-studio" style={{ fontFamily: 'var(--font-dm-sans, sans-serif)' }}>
      <EventForm mode="create" draftOwnerId={user?.id} organizerName={owner?.name} />
    </div>
  )
}
