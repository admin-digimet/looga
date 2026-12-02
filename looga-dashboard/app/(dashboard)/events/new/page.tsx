import { Inter } from 'next/font/google'
import './event-studio.css'
import EventForm from '@/components/events/EventForm'

const inter = Inter({
  variable: '--font-pro-inter',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
})

export default function NewEventPage() {
  return (
    <div className={`pro-event-studio ${inter.variable}`}>
      <EventForm mode="create" />
    </div>
  )
}
