'use client';
import { spotlight } from '@/lib/experience/spotlight';
import { EditorialSpotlight } from '@/components/home/EditorialSpotlight';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, CalendarDays, Tag, ArrowRight } from 'lucide-react';
import { Recommendations } from '@/components/home/Recommendations';
import { ExperienceScope } from '@/components/experience/controls';
import { cardDate } from '@looga/event-ui';
import { EventCard, cardPrice } from '@/components/EventCard';
import { EventCardSkeleton } from '@/components/EventCardSkeleton';
import * as eventsApi from '@/lib/api/events';
import { CATEGORY_GROUPS } from '@/components/search/SearchFilters';

// Source unique : mêmes identifiants historiques que les filtres Explorer.
const CATEGORY_IMAGES = [
  'https://images.unsplash.com/photo-1744313930610-1649242d1fcd?w=700&q=80', // Soirées & Clubs : photographie provisoire, Unsplash / Artem Polezhaev
  'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=700&q=80',
  'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=700&q=80',
  'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=700&q=80',
];
const CATEGORIES = CATEGORY_GROUPS.map((group, index) => ({
  label: group.label,
  slugs: group.keys,
  image: CATEGORY_IMAGES[index],
}));

function FeaturePoster({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  const frame = 'h-[clamp(13rem,68vw,19rem)] w-full md:h-96';
  if (!src || broken)
    return (
      <div className={frame + ' grid place-items-center bg-white/5'}>
        Visuel indisponible
      </div>
    );
  return (
    <>
      <img
        aria-hidden="true"
        alt=""
        src={src}
        className="absolute inset-0 -z-10 size-full object-cover opacity-20 blur-xl"
      />
      <img
        src={src}
        onError={() => setBroken(true)}
        alt=""
        className={frame + ' object-contain'}
      />
    </>
  );
}

export default function HomePage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['home-events', 'Tous', 9],
    queryFn: () => eventsApi.searchEvents({ page: 1, pageSize: 9 }),
    staleTime: 30000,
  });
  return (
    <ExperienceScope>
      <PublicHeader />
      <main>
        <h1 className="sr-only">Découvrir les événements Looga</h1>
        <Recommendations discovery={data?.data ?? []}>
          {(feature, events, preferredCity) => {
            const lead = spotlight(feature);
            return (
              <>
                <div className="mx-auto max-w-[1400px] px-5 pt-6 md:px-9">
                  {lead?.kind==='editorial' && <EditorialSpotlight candidate={lead.candidate}/>}
                  {feature && (
                    <section
                      key={feature.id}
                      className="relative isolate mb-6 grid items-center overflow-hidden rounded-2xl bg-[#351850] text-white md:grid-cols-2"
                    >
                      <FeaturePoster
                        key={feature.image}
                        src={feature.image || ''}
                      />
                      <div className="grid min-w-0 [overflow-wrap:anywhere] justify-items-start gap-3 p-4 lg:p-10">
                        <span className="font-bold uppercase tracking-widest text-sm">
                          À la une
                        </span>
                        <h2>{feature.name}</h2>
                        <p>
                          {feature.secretLocation
                            ? 'Lieu secret'
                            : feature.location || feature.city}{' '}
                          ·{' '}
                          {
                            cardDate({
                              title: feature.name,
                              category: feature.category,
                              date: feature.date,
                              time: feature.time,
                              startAt: feature.startAt,
                              endAt: feature.endAt,
                              timezone: feature.timezone,
                              tickets: feature.ticketTypes,
                            }).label
                          }
                        </p>
                        <strong>{cardPrice(feature)}</strong>
                        <Link
                          className="exp-button max-w-full whitespace-normal! text-center"
                          data-variant="primary"
                          href={'/events/' + encodeURIComponent(feature.id)}
                        >
                          Découvrir l’événement
                        </Link>
                      </div>
                    </section>
                  )}
                  <div className="flex gap-2 overflow-x-auto p-1">
                    <Link
                      href="/search?period=tonight"
                      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#F1E9FF] px-5 min-h-12 text-sm font-semibold text-[#351850] hover:bg-[#622CBD] hover:text-white"
                    >
                      <CalendarDays size={17} /> Ce soir
                    </Link>
                    <Link
                      href="/search?period=weekend"
                      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#F1E9FF] px-5 min-h-12 text-sm font-semibold text-[#351850] hover:bg-[#622CBD] hover:text-white"
                    >
                      <CalendarDays size={17} /> Ce week-end
                    </Link>
                    <Link
                      href="/search?price=free"
                      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#F1E9FF] px-5 min-h-12 text-sm font-semibold text-[#351850] hover:bg-[#622CBD] hover:text-white"
                    >
                      <Tag size={17} /> Gratuit
                    </Link>
                    <Link
                      href="/search?cities=Abidjan"
                      className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#F1E9FF] px-5 min-h-12 text-sm font-semibold text-[#351850] hover:bg-[#622CBD] hover:text-white"
                    >
                      <MapPin size={17} /> À Abidjan
                    </Link>
                  </div>
                </div>
                <section className="mx-auto max-w-[1400px] px-5 md:px-9 pt-10 md:pt-14 pb-12">
                  <h2 className="font-heading text-2xl md:text-3xl font-extrabold mb-6">
                    C’EST QUOI TON MOOD ?
                  </h2>
                  <div className="mt-5 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-4 md:gap-5 md:overflow-visible md:pb-0">
                    {CATEGORIES.map((category) => (
                      <Link
                        key={category.label}
                        href={`/search?categories=${category.slugs.join(',')}`}
                        className="group relative aspect-[1.25/1] w-[78%] max-w-[300px] shrink-0 snap-start md:aspect-[1.65/1] md:w-auto md:max-w-none overflow-hidden rounded-xl bg-[#351850] text-white"
                      >
                        <div
                          className="absolute inset-0 bg-cover bg-center "
                          style={{
                            backgroundImage: `url('${category.image}')`,
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#16091f]/95 via-[#16091f]/20 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 lg:p-5">
                          <span className="font-extrabold text-sm lg:text-lg leading-tight">
                            {category.label}
                          </span>
                          <ArrowRight
                            size={20}
                            className="shrink-0 text-[#FF5C1A]"
                          />
                        </div>
                      </Link>
                    ))}
                  </div>
                </section>

                {(events.length > 0 || isLoading || isError || !feature) && (
                  <section className="mx-auto max-w-[1400px] px-5 md:px-9 pb-12">
                    <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                      <h2>Événements à découvrir</h2>
                      <Link
                        href="/search"
                        className="flex min-h-12 items-center gap-2 font-semibold text-[#622CBD]"
                      >
                        Tout voir <ArrowRight size={16} />
                      </Link>
                    </div>
                    {isError ? (
                      <p role="alert">
                        Catalogue indisponible.{' '}
                        <button className="underline" onClick={() => refetch()}>
                          Réessayer
                        </button>
                      </p>
                    ) : (
                      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        {isLoading ? (
                          Array.from({ length: 8 }, (_, i) => (
                            <EventCardSkeleton key={i} />
                          ))
                        ) : events.length ? (
                          events.map((event) => (
                            <EventCard key={event.id} event={event} />
                          ))
                        ) : (
                          <p className="col-span-full">
                            Aucune sortie disponible pour le moment.{' '}
                            {preferredCity && (
                              <Link
                                className="underline"
                                href={
                                  '/search?cities=' +
                                  encodeURIComponent(preferredCity)
                                }
                              >
                                Voir le catalogue à {preferredCity}
                              </Link>
                            )}{' '}
                            Essaie une autre ville ou reviens plus tard.
                          </p>
                        )}
                      </div>
                    )}
                  </section>
                )}
              </>
            );
          }}
        </Recommendations>
      </main>
      <PublicFooter />
    </ExperienceScope>
  );
}
