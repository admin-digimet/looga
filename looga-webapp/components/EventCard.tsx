'use client';
import * as React from 'react';
import Link from 'next/link';
import { createEventCard, getEventCardState, type EventCardData } from '@looga/event-ui';
import { useSavedStore } from '@/lib/store/savedStore';
import type { Event } from '@/types';
const { EventCardView } = createEventCard(React);
function toCardData(event: Event): EventCardData {
  return { title:event.name, category:event.category, image:event.image, date:event.date, time:event.time,startAt:event.startAt,endAt:event.endAt,timezone:event.timezone,
    place:event.city && !event.secretLocation && !event.location.includes(event.city) ? [event.location,event.city].filter(Boolean).join(' · ') : event.location, organizer:event.organizer?.name || event.organizerName, status:event.status,
    rescheduledDate:event.rescheduledDate, tickets:event.ticketTypes, minPrice:event.minPrice,
    pricePublished:event.pricePublished, isSoldOut:event.isSoldOut, publishedAt:event.publishedAt, sponsored:event.isSponsored };
}
export function eventCardState(event: Event) { return getEventCardState(toCardData(event)); }
export function EventCard({event}: {event: Event; compactTime?:boolean; highlightFreePrice?:boolean; hideOrganizer?:boolean; darkVariant?:boolean; showAction?:boolean}) {
  const saved=useSavedStore(s=>s.saved.includes(event.id));
  const toggle=useSavedStore(s=>s.toggle);
  const href='/events/'+encodeURIComponent(event.id);
  return <EventCardView data={toCardData(event)} href={href} bookingHref={href+'#billetterie'} saved={saved} onToggleSaved={()=>toggle(event.id)} renderLink={props=><Link {...props}/>}/>;
}
