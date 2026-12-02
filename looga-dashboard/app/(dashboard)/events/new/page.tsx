import { Inter } from 'next/font/google'
import './event-studio.css'
import TopNav from '@/components/layout/TopNav'
import EventForm from '@/components/events/EventForm'

const inter = Inter({
  variable: '--font-pro-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

export default function NewEventPage() {
  return (
    <>
      <TopNav
        title="Créer un événement"
        subtitle="L'événement sera visible sur l'app mobile après publication"
        backHref="/events"
      />
      <div className={`pro-event-studio ${inter.variable}`}>
        <div className="max-w-3xl">
          <EventForm mode="create" />
        </div>
      </div>
    </>
  )
}
