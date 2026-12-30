'use client';
import * as React from 'react';
import Link from 'next/link';
import {
  cardDate,
  getEventCardState,
  type EventCardData,
} from '@looga/event-ui';
import { useSavedStore } from '@/lib/store/savedStore';
import type { Event } from '@/types';
import { formatPrice, formatPriceFrom } from '@/lib/utils';
import { Heart } from 'lucide-react';
function toCardData(event: Event): EventCardData {
  return {
    title: event.name,
    category: event.category,
    image: event.image,
    date: event.date,
    time: event.time,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    place: event.secretLocation
      ? 'Lieu secret'
      : event.city &&
          !event.secretLocation &&
          !event.location.includes(event.city)
        ? [event.location, event.city].filter(Boolean).join(' · ')
        : event.location,
    organizer: event.organizer?.name || event.organizerName,
    status: event.status,
    rescheduledDate: event.rescheduledDate,
    tickets: event.ticketTypes,
    minPrice: event.minPrice,
    pricePublished: event.pricePublished,
    isSoldOut: event.isSoldOut,
    publishedAt: event.publishedAt,
    sponsored: event.isSponsored,
  };
}
export function eventDate(event: Event) {
  return cardDate(toCardData(event)).label;
}
export function eventCardState(event: Event) {
  return getEventCardState(toCardData(event));
}
export function EventCard({
  event,
  portrait = false,
}: {
  event: Event;
  portrait?: boolean;
  compactTime?: boolean;
  highlightFreePrice?: boolean;
  hideOrganizer?: boolean;
  darkVariant?: boolean;
  showAction?: boolean;
}) {
  const saved = useSavedStore((s) => s.saved.includes(event.id));
  const toggle = useSavedStore((s) => s.toggle);
  const href = '/events/' + encodeURIComponent(event.id);

  const data = toCardData(event);
  const [failed, setFailed] = React.useState<string>();
  const price = cardPrice(event);
  const unavailable = [
    'Annulé',
    'Terminé',
    'Reporté',
    'Complet',
    'Billetterie fermée',
  ].includes(price);
  return (
    <article className="ux-card relative h-full flex min-w-0 flex-col [overflow-wrap:anywhere]">
      <Link id={"card-"+event.id} href={href} className="group flex-1">
        <div
          className={`relative grid place-items-center overflow-hidden rounded-2xl bg-[#eeeaf2] text-[#665B70] ${portrait ? 'aspect-[4/5]' : 'aspect-[16/10]'}`}
        >
          {event.image && failed !== event.image ? (
            <img
              className="absolute inset-0 size-full object-contain"
              onLoad={(e) => {
                const img = e.currentTarget;
                img.parentElement!.style.backgroundColor =
                  img.naturalWidth > img.naturalHeight ? '#eeeaf2' : '#e6dff0';
              }}
              alt=""
              loading="lazy"
              src={event.image}
              onError={() => setFailed(event.image)}
            />
          ) : (
            'Visuel indisponible'
          )}
        </div>
        <div className="grid gap-1 pt-3">
          <h3 className="line-clamp-2 text-xl font-bold group-hover:underline">
            {event.name}
          </h3>
          <span className="text-sm">{data.place || 'Lieu à confirmer'}</span>
          <span className="text-sm">{cardDate(data).label}</span>
        </div>
      </Link>
      <div className="flex items-center justify-between gap-2">
        <strong
          className={
            unavailable
              ? 'rounded-lg bg-[#f1e9ff] px-2 py-1 text-[#351850]'
              : 'text-lg'
          }
        >
          {price}
        </strong>
        <button
          type="button"
          className="absolute right-2 top-2 grid size-12 rounded-full bg-white text-[#351850] place-items-center aria-pressed:text-[#bf4119]"
          aria-label={
            (saved ? 'Retirer des favoris • ' : 'Ajouter aux favoris • ') +
            event.name
          }
          aria-pressed={saved}
          onClick={() => toggle(event.id)}
        >
          <Heart size={22} fill={saved ? 'currentColor' : 'none'} />
        </button>
      </div>
    </article>
  );
}

export function cardPrice(event: Event) {
  const s = eventCardState(event);
  if (s.cancelled) return 'Annulé';
  if (s.ended) return 'Terminé';
  if (s.postponed) return 'Reporté';
  if (
    event.status === 'closed' ||
    (event.ticketTypes.length &&
      event.ticketTypes.every((t) => t.active === false))
  )
    return 'Billetterie fermée';
  if (s.soldOut) return 'Complet';
  if (s.price === null) return 'Prix non renseigné';
  if (s.mixed) return 'Gratuit et payant';
  const hasHigherPrice = event.ticketTypes.some(
    (ticket) =>
      ticket.active !== false &&
      !ticket.soldOut &&
      ticket.stock > 0 &&
      ticket.price > (s.price ?? 0),
  );
  return hasHigherPrice ? formatPriceFrom(s.price) : formatPrice(s.price);
}
