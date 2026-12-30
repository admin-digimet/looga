'use client';
import { readChoice } from '@/lib/experience/selection';
import { useAuthStore } from '@/lib/store/authStore';
import { EventMap } from '@/components/search/EventMap';
import { VerifiedHost } from '@/components/VerifiedHost';

import { SecretVenue } from '@/components/SecretVenue';
import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  createEventDetail,
  createEventAbout,
  createEventSchedule,
  createEventArtists,
  createEventProgram,
  createEventGallery,
  createEventTickets,
  galleryPhotos,
  visibleProgram,
  getEventCardState,
  type EventDetailData,
} from '@looga/event-ui';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  MapPin,
  Flag,
  ChevronDown,
  ExternalLink,
  X,
} from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { TicketModal } from '@/components/TicketModal';
import { EventCard } from '@/components/EventCard';
import { ReportEventModal } from '@/components/ReportEventModal';
import { useEvent, useSimilarEvents } from '@/hooks/useEvents';
import { useSavedStore } from '@/lib/store/savedStore';
import { formatEventDate, formatPrice } from '@/lib/utils';

const { EventDetailHeader, EventBookingPanel, EventDetailView } =
  createEventDetail(React);

const { EventAbout } = createEventAbout(React);
const { TicketCard } = createEventTickets(React);
const { EventGallery, EventLightbox } = createEventGallery(React);
const { EventProgram } = createEventProgram(React);
const { EventArtists } = createEventArtists(React);
const { EventSchedule, EventLocation } = createEventSchedule(React);

function EventDetailSkeleton() {
  return (
    <div className="max-w-[1280px] mx-auto px-4 md:px-6 lg:px-8 py-8 animate-pulse motion-reduce:animate-none">
      <div className="w-24 h-4 bg-[#30243d] rounded mb-6" />
      <div className="w-full aspect-[4/3] md:aspect-[16/9] lg:aspect-[21/9] bg-[#30243d] rounded-xl mb-8" />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] gap-8">
        <div className="space-y-4">
          <div className="h-8 bg-[#30243d] rounded w-3/4" />
          <div className="h-20 bg-[#30243d] rounded" />
          <div className="h-6 bg-[#30243d] rounded w-1/2" />
          <div className="h-4 bg-[#30243d] rounded w-full" />
          <div className="h-4 bg-[#30243d] rounded w-full" />
          <div className="h-4 bg-[#30243d] rounded w-2/3" />
        </div>
        <div className="hidden lg:block">
          <div className="h-52 bg-[#30243d] rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: event, isLoading, isError, error, refetch } = useEvent(id);
  const account = useAuthStore((s) => (s.isAuthenticated ? s.user?.id : null));
  useEffect(() => {
    if (account && event?.id === id && readChoice(id, account)?.resume)
      setShowModal(true);
  }, [account, event?.id, id]);
  const [showModal, setShowModal] = useState(false);
  const [initialTicket, setInitialTicket] = useState<string | null>(null);
  const [artistOverlay, setArtistOverlay] = useState(false);
  const [programOverlay, setProgramOverlay] = useState(false);
  const { data: similarEvents } = useSimilarEvents({
    category: event?.category,
    excludeId: event?.id ?? '',
    limit: 4,
  });
  const isSaved = useSavedStore((s) =>
    event ? s.saved.includes(event.id) : false,
  );
  const toggleSaved = useSavedStore((s) => s.toggle);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activePhoto, setActivePhoto] = useState<string | null>(null);
  const similarCarouselRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isLoading || !event || typeof IntersectionObserver === 'undefined')
      return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = document.querySelectorAll<HTMLElement>(
      '[data-event-reveal]',
    );
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('opacity-0', 'translate-y-4');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08 },
    );
    elements.forEach((element) => {
      element.classList.add(
        'transition-all',
        'duration-700',
        'opacity-0',
        'translate-y-4',
      );
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
      elements.forEach((element) =>
        element.classList.remove('opacity-0', 'translate-y-4'),
      );
    };
  }, [isLoading, event]);

  async function handleShare() {
    if (!event) return;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const data = {
      title: event.name,
      text: `Découvre ${event.name} sur Looga`,
      url,
    };
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share(data);
      } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setShareMessage('Lien copié dans le presse-papier ✓');
        setTimeout(() => setShareMessage(null), 2500);
      }
    } catch {
      // user cancelled share — no-op
    }
  }

  if (isLoading) {
    return (
      <div className="participant min-h-screen bg-[#180e24] text-white">
        <PublicHeader />
        <main>
          <EventDetailSkeleton />
        </main>
        <PublicFooter />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="participant min-h-screen bg-[#180e24] text-white">
        <PublicHeader />
        <main className="max-w-[1200px] mx-auto px-4 py-16 text-center">
          <h1 className="mb-4 text-3xl font-bold">Événement indisponible</h1>
          <p className="text-[#c6bcd0] mb-4">
            <span role="alert">
              {[404, 406].includes((error as { status?: number })?.status ?? 0)
                ? 'Événement introuvable ou non publié.'
                : 'Impossible de charger cet événement.'}
            </span>
          </p>
          <button className="mr-5 underline" onClick={() => refetch()}>
            Réessayer
          </button>
          <button
            onClick={() => router.push('/')}
            className="text-orange hover:underline font-semibold"
          >
            Retour à l&apos;accueil
          </button>
        </main>
        <PublicFooter />
      </div>
    );
  }

  // Uniquement les médias effectivement transmis par l'API.
  const gallery = galleryPhotos(
    event.image || '',
    event.gallery ||
      (event.images || []).map((src, i) => ({ id: 'photo-' + i, src })),
  );
  const hasGallery = gallery.some((p) => p.src !== event.image);
  const detail: EventDetailData = {
    title: event.name,
    category: event.category,
    image: event.image,
    date: event.date,
    time: event.time,
    startAt: event.startAt,
    endAt: event.endAt,
    timezone: event.timezone,
    place: event.secretLocation ? 'Lieu secret' : event.location,
    organizer: event.organizer?.name || event.organizerName,
    organizerLogo: event.organizer?.logo_url || undefined,
    organizerDescription: event.organizer?.description || undefined,
    organizerWebsite: event.organizer?.website || undefined,
    status: event.status,
    rescheduledDate: event.rescheduledDate,
    tickets: event.ticketTypes,
    minPrice: event.minPrice,
    pricePublished: event.pricePublished,
    isSoldOut: event.isSoldOut,
  };
  const cardState = getEventCardState(detail);
  const closed =
    event.status === 'closed' ||
    (event.ticketTypes.length > 0 &&
      event.ticketTypes.every((t) => t.active === false));
  const freeOnly =
    event.ticketTypes.length > 0 &&
    event.ticketTypes.every((t) => t.price === 0);
  const hasPaid = event.ticketTypes.some(
    (t) => Number.isFinite(t.price) && t.price > 0,
  );
  const bookingBlocked =
    closed ||
    cardState.cancelled ||
    cardState.postponed ||
    cardState.ended ||
    cardState.soldOut ||
    !event.ticketTypes.some(
      (t) => t.active !== false && !t.soldOut && t.stock > 0,
    );
  const sections = [
    ...(event.description ? [{ id: 'a-propos', label: 'À propos' }] : []),
    ...(event.date ? [{ id: 'dates', label: 'Dates' }] : []),
    ...(event.artists?.length ? [{ id: 'artistes', label: 'Artistes' }] : []),
    ...(visibleProgram(event.program || []).length
      ? [{ id: 'programme', label: 'Programme' }]
      : []),
    ...(hasGallery ? [{ id: 'galerie', label: 'Galerie' }] : []),
    ...(event.location ? [{ id: 'lieu', label: 'Lieu' }] : []),
    ...(event.ticketTypes.length
      ? [{ id: 'billetterie', label: 'Billets' }]
      : []),
  ];
  const panel = (mobile = false) =>
    closed ? (
      <div
        className={mobile ? 'looga-booking-mobile' : 'looga-booking-desktop'}
        role="status"
      >
        Billetterie fermée
      </div>
    ) : (
      <EventBookingPanel data={detail} onBook={book} mobile={mobile} />
    );
  const book = () => {
    if (!bookingBlocked) {
      setInitialTicket(null);
      setShowModal(true);
    }
  };
  const chooseTicket = (id: string) => {
    if (!bookingBlocked) {
      setInitialTicket(id);
      setShowModal(true);
    }
  };

  return (
    <div className="participant min-h-screen bg-[#180e24] text-white">
      <PublicHeader />
      <main>
        {event.image && <img src={event.image} alt="" className="event-aura" />}
        <EventDetailView
          header={
            <EventDetailHeader
              data={detail}
              now={now}
              saved={isSaved}
              onBack={() => router.back()}
              onSave={() => toggleSaved(event.id)}
              onShare={handleShare}
              onExpand={event.image ? () => setActivePhoto('hero') : undefined}
              shareMessage={shareMessage}
            />
          }
          sections={sections}
          overlayOpen={
            showModal ||
            reportOpen ||
            activePhoto !== null ||
            artistOverlay ||
            programOverlay
          }
          desktopBooking={panel()}
          mobileBooking={panel(true)}
          content={
            <>
              {event.organizer?.id && <VerifiedHost id={event.organizer.id} />}
              <EventAbout data={{ description: event.description }} />

              <EventSchedule
                title={event.name}
                date={event.date}
                time={event.time}
                startAt={event.startAt}
                endAt={event.endAt}
                timezone={event.timezone}
                place={event.location}
                status={event.status}
                rescheduledDate={event.rescheduledDate}
                extras={event.schedule}
              />
              {event.secretLocation ? (
                <SecretVenue id={event.id} />
              ) : (
                <EventLocation
                  title={event.name}
                  date={event.date}
                  time={event.time}
                  place={event.location}
                  locationUrl={event.locationUrl}
                />
              )}

              {!event.secretLocation &&
                event.latitude != null && Math.abs(event.latitude)<=90 &&
                event.longitude != null && Math.abs(event.longitude)<=180 && (
                  <details className="mb-8">
                    <summary className="cursor-pointer py-3">
                      Voir le lieu sur la carte
                    </summary>
                    <VenueMap event={event} />
                  </details>
                )}
              <EventArtists
                artists={event.artists || []}
                onOverlayChange={setArtistOverlay}
              />
              <EventProgram
                activities={event.program || []}
                artists={event.artists || []}
                recurring={event.schedule?.kind === 'recurring'}
                onOverlayChange={setProgramOverlay}
              />

              {hasGallery && (
                <EventGallery
                  photos={gallery}
                  main={event.image}
                  onOpen={setActivePhoto}
                />
              )}

              {event.ticketTypes.some((t) => !Number.isFinite(t.price)) && (
                <p>Les billets sans tarif publié sont indisponibles.</p>
              )}
              {event.ticketTypes.some((t) => Number.isFinite(t.price)) && (
                <section id="billetterie" className="looga-ticket-list">
                  <h2>Billets disponibles</h2>
                  {event.ticketTypes
                    .filter((t) => Number.isFinite(t.price))
                    .map((t) => (
                      <TicketCard
                        key={t.id}
                        ticket={t}
                        blocked={bookingBlocked}
                        onChoose={() => chooseTicket(t.id)}
                      />
                    ))}
                  <p className="looga-ticket-note">
                    {freeOnly
                      ? 'Gratuit · Aucun frais'
                      : hasPaid
                        ? 'Billets payants · 2 % de frais de service en supplément.'
                        : 'Aucun frais sur les billets gratuits.'}
                  </p>
                </section>
              )}

              {/* FAQ interactive : ne pas inventer de conditions propres à l'organisateur */}
              <h2 className="text-2xl font-bold text-white mb-4 sm:mb-6">
                Foire aux questions
              </h2>
              <div
                className="space-y-3 mb-10 sm:mb-16"
                aria-label="Questions fréquentes"
                role="group"
              >
                {[
                  {
                    question: "Comment récupérer mon billet après l'achat ?",
                    answer:
                      'Une fois ta réservation confirmée, retrouve ton billet directement dans la rubrique « Mes billets » de ton compte Looga. Tu pourras le présenter à l’entrée de l’événement grâce à son QR code.',
                  },
                  ...(hasPaid
                    ? [
                        {
                          question:
                            'Quels moyens de paiement puis-je utiliser ?',
                          answer:
                            'Les paiements en ligne sont actuellement indisponibles.',
                        },
                      ]
                    : []),
                  {
                    question: 'Dois-je imprimer mon billet pour entrer ?',
                    answer:
                      'Pas besoin d’imprimer ton billet ! Présente simplement ton QR code depuis ton téléphone à l’entrée de l’événement. Pense à augmenter la luminosité de ton écran pour faciliter le scan.',
                  },
                ].map(({ question, answer }, i) => (
                  <div
                    key={question}
                    className="overflow-hidden rounded-xl border border-white/10 bg-[#21172c]"
                  >
                    <button
                      type="button"
                      aria-expanded={openFaq === i}
                      onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-[#eee7f4] transition-colors hover:text-[#FF9B59] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#FF9B59]"
                    >
                      {question}
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 transition-transform ${openFaq === i ? 'rotate-180 text-[#FF5C1A]' : 'text-[#a99ab9]'}`}
                      />
                    </button>
                    {openFaq === i && (
                      <p className="px-5 pb-5 text-sm leading-relaxed text-[#c6bcd0]">
                        {answer}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Événements similaires */}
              {similarEvents && similarEvents.length > 0 && (
                <>
                  <h2 className="text-2xl font-bold text-white mb-4 sm:mb-6">
                    Pourrait aussi t&apos;intéresser
                  </h2>
                  <div
                    ref={similarCarouselRef}
                    className="mb-9 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] sm:mb-12"
                  >
                    {similarEvents.map((e) => (
                      <div
                        key={e.id}
                        className="flex w-[85%] shrink-0 snap-start flex-col sm:w-[48%]"
                      >
                        <EventCard event={e} />
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="flex justify-center mb-16 lg:mb-0">
                <button
                  type="button"
                  onClick={() => setReportOpen(true)}
                  className="flex items-center gap-2 text-orange hover:underline text-sm font-semibold"
                >
                  <Flag className="w-4 h-4" /> Signaler cet événement
                </button>
              </div>
            </>
          }
        />
      </main>
      <div className="pb-28 lg:pb-0">
        <PublicFooter />
      </div>

      <div className="looga-event-theme">
        <EventLightbox
          photos={gallery}
          active={activePhoto}
          onChange={setActivePhoto}
          title={event.name}
        />
      </div>

      {/* Ticket purchase modal */}
      {showModal && !bookingBlocked && (
        <TicketModal
          event={event}
          initialTicketId={initialTicket}
          onClose={() => setShowModal(false)}
        />
      )}

      {/* Report event modal */}
      <ReportEventModal
        eventId={event.id}
        eventTitle={event.name}
        open={reportOpen}
        onClose={() => setReportOpen(false)}
      />
    </div>
  );
}

function VenueMap({ event }: { event: import('@/types').Event }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const rows = React.useMemo(() => [event], [event]);
  useEffect(() => {
    const details = ref.current?.closest('details');
    if (!details) return;
    const toggle = () => setOpen(details.open);
    toggle();
    details.addEventListener('toggle', toggle);
    return () => details.removeEventListener('toggle', toggle);
  }, []);
  return <div ref={ref}>{open && <EventMap events={rows} />}</div>;
}
