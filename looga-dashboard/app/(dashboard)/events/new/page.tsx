import './event-studio.css'
import EventForm from '@/components/events/EventForm'

export default function NewEventPage() {
  return (
    <div className="pro-event-studio" style={{ fontFamily: 'var(--font-dm-sans, sans-serif)' }}>
      <EventForm mode="create" />
    </div>
  )
}
