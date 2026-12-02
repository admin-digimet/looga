'use client';

import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createEventDetail, getEventCardState, type EventDetailData } from '@looga/event-ui';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, CalendarDays, MapPin, Flag, ChevronDown, ExternalLink, X } from 'lucide-react';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';
import { TicketModal } from '@/components/TicketModal';
import { EventCard } from '@/components/EventCard';
import { ReportEventModal } from '@/components/ReportEventModal';
import { useEvent, useSimilarEvents } from '@/hooks/useEvents';
import { useSavedStore } from '@/lib/store/savedStore';
import { formatEventDate, formatPrice } from '@/lib/utils';

const { EventDetailHeader, EventBookingPanel, EventDetailView } = createEventDetail(React);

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
  const { data: event, isLoading, isError } = useEvent(id);
  const [showModal, setShowModal] = useState(false);
  const { data: similarEvents } = useSimilarEvents({
    category: event?.category,
    excludeId: event?.id ?? '',
    limit: 4,
  });
  const isSaved = useSavedStore((s) => (event ? s.saved.includes(event.id) : false));
  const toggleSaved = useSavedStore((s) => s.toggle);
  const [shareMessage, setShareMessage] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [descriptionOpen, setDescriptionOpen] = useState(true);
  const [photoIndex, setPhotoIndex] = useState<number | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const galleryCountRef = useRef(1);
  const artistsCarouselRef = useRef<HTMLDivElement | null>(null);
  const similarCarouselRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (photoIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoIndex(null);
      if (e.key === 'ArrowRight') setPhotoIndex((i) => i === null ? null : (i + 1) % galleryCountRef.current);
      if (e.key === 'ArrowLeft') setPhotoIndex((i) => i === null ? null : (i - 1 + galleryCountRef.current) % galleryCountRef.current);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photoIndex]);
  useEffect(() => {
    setNow(Date.now());
    const interval = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (isLoading || !event || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const elements = document.querySelectorAll<HTMLElement>('[data-event-reveal]');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.remove('opacity-0', 'translate-y-4');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    elements.forEach((element) => {
      element.classList.add('transition-all', 'duration-700', 'opacity-0', 'translate-y-4');
      observer.observe(element);
    });
    return () => {
      observer.disconnect();
      elements.forEach((element) => element.classList.remove('opacity-0', 'translate-y-4'));
    };
  }, [isLoading, event]);

  async function handleShare() {
    if (!event) return;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    const data = { title: event.name, text: `Découvre ${event.name} sur Looga`, url };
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
      <div className="min-h-screen bg-[#130d1c] text-white font-sans">
        <PublicHeader />
        <main><EventDetailSkeleton /></main>
        <PublicFooter />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="min-h-screen bg-[#130d1c] text-white font-sans">
        <PublicHeader />
        <main className="max-w-[1200px] mx-auto px-4 py-16 text-center">
          <p className="text-[#c6bcd0] mb-4">Événement introuvable.</p>
          <button onClick={() => router.push('/')} className="text-orange hover:underline font-semibold">
            Retour à l&apos;accueil
          </button>
        </main>
        <PublicFooter />
      </div>
    );
  }

  // Uniquement les médias effectivement transmis par l'API.
  const gallery = Array.from(new Set([event.image, ...(event.images ?? [])].filter((image): image is string => typeof image === 'string' && image.trim().length > 0)));
  galleryCountRef.current = Math.max(1, gallery.length);
  const hasGallery = gallery.length > 1;
  const canShowDirections = !!event.locationUrl && /^https?:\/\//i.test(event.locationUrl);
  const eventTime = event.time ? String(event.time).replace(/^(\d{1,2}):(\d{2})(?::\d{2})?$/, '$1h$2') : null;
  const detail:EventDetailData = { title:event.name,category:event.category,image:event.image,date:event.date,time:event.time,place:event.location,organizer:event.organizer?.name||event.organizerName,organizerLogo:event.organizer?.logo_url||undefined,organizerDescription:event.organizer?.description||undefined,organizerWebsite:event.organizer?.website||undefined,status:event.status,rescheduledDate:event.rescheduledDate,tickets:event.ticketTypes,minPrice:event.minPrice,pricePublished:event.pricePublished,isSoldOut:event.isSoldOut };
  const cardState=getEventCardState(detail);
  const bookingBlocked=cardState.cancelled||cardState.postponed||cardState.soldOut||!event.ticketTypes.some(t=>t.active!==false&&!t.soldOut&&t.stock>0);
  const sections=[...(event.description?[{id:'a-propos',label:'À propos'}]:[]),...(event.date?[{id:'dates',label:'Dates'}]:[]),...(event.artists?.length?[{id:'artistes',label:'Artistes'}]:[]),...(hasGallery?[{id:'galerie',label:'Galerie'}]:[]),...(event.location?[{id:'lieu',label:'Lieu'}]:[]),...(event.ticketTypes.length?[{id:'billetterie',label:'Billets'}]:[])];
  const book=()=>{if(!bookingBlocked)setShowModal(true);};

  return (
    <div className="min-h-screen bg-[#130d1c] text-white font-sans">
      <PublicHeader />
      <main>
        <EventDetailView
          header={<EventDetailHeader data={detail} now={now} saved={isSaved} onBack={()=>router.back()} onSave={()=>toggleSaved(event.id)} onShare={handleShare} onExpand={gallery.length?()=>setPhotoIndex(0):undefined} shareMessage={shareMessage}/>}
          sections={sections}
          overlayOpen={showModal||reportOpen||photoIndex!==null}
          desktopBooking={<EventBookingPanel data={detail} onBook={book}/>}
          mobileBooking={<EventBookingPanel data={detail} onBook={book} mobile/>}
          content={<>
              {/* Infos pratiques : une carte date et une carte lieu, sans carte géographique intégrée */}
              <section data-event-reveal className="mb-7 sm:mb-9">
                <h2 className="mb-4 text-2xl font-bold text-white">Infos pratiques</h2>
                <div className="space-y-3">
                  <div id="dates" className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#24152f] p-4 sm:p-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#352441]"><CalendarDays className="h-6 w-6 text-[#FF5C1A]" /></div>
                    <div><p className="font-bold text-white">{formatEventDate(event.date)}</p>{eventTime && <p className="text-sm text-[#b9aec7]">{eventTime}</p>}</div>
                  </div>
                  <div id="lieu" className="flex items-start gap-4 rounded-xl border border-white/10 bg-[#24152f] p-4 sm:p-5">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#352441]"><MapPin className="h-6 w-6 text-[#FF5C1A]" /></div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-white">{event.location || 'Lieu à confirmer'}</p>
                      {canShowDirections && <a href={event.locationUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-[#FF5C1A] hover:underline">Voir l’itinéraire <ExternalLink className="h-4 w-4" /></a>}
                    </div>
                  </div>
                </div>
              </section>

              {event.description && <section id="a-propos" data-event-reveal className="mb-8 sm:mb-10 overflow-hidden rounded-2xl border border-white/10 bg-[#21172c]">
                <button type="button" aria-expanded={descriptionOpen} onClick={() => setDescriptionOpen(!descriptionOpen)} className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-lg font-bold text-white">
                  À propos de l’événement <ChevronDown className={`h-5 w-5 shrink-0 text-[#FF5C1A] transition-transform ${descriptionOpen ? 'rotate-180' : ''}`} />
                </button>
                {descriptionOpen && <p className="whitespace-pre-line border-t border-white/10 px-5 py-5 text-[15px] leading-relaxed text-[#d3cbdc]">{event.description}</p>}
              </section>}

              {/* Artistes disponibles : vrais noms/images fournis par l'événement */}
              {!!event.artists?.length && <section id="artistes" data-event-reveal className="mb-8 sm:mb-10">
                <div className="mb-4 flex items-center justify-between gap-4"><h2 className="text-2xl font-bold text-white">Artistes et intervenants</h2><div className="hidden gap-2 sm:flex"><button type="button" aria-label="Artistes précédents" onClick={() => artistsCarouselRef.current?.scrollBy({left:-250,behavior:'smooth'})} className="rounded-full border border-white/20 p-2"><ChevronLeft className="h-5 w-5" /></button><button type="button" aria-label="Artistes suivants" onClick={() => artistsCarouselRef.current?.scrollBy({left:250,behavior:'smooth'})} className="rounded-full border border-white/20 p-2"><ChevronRight className="h-5 w-5" /></button></div></div>
                <div ref={artistsCarouselRef} className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none]">
                  {event.artists.map((artist) => <div key={artist.id} className="w-[66%] shrink-0 snap-start overflow-hidden rounded-[22px] border border-white/10 bg-[#21172c] sm:w-[210px]">
                    <div className="relative aspect-[3/4] bg-[#352441]">{artist.image ? <img src={artist.image} alt={artist.name} className="h-full w-full object-cover" /> : <div className="flex h-full w-full items-center justify-center text-5xl font-bold text-[#FF5C1A]">{artist.name.slice(0,1)}</div>}<div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#21172c] to-transparent" /></div>
                    <p className="px-4 pb-4 pt-2 font-semibold text-white">{artist.name}</p>
                  </div>)}
                </div>
              </section>}

              {/* Galerie uniquement si plusieurs photos réelles */}
              {hasGallery && <section id="galerie" data-event-reveal className="mb-8 sm:mb-10">
                <h2 className="mb-4 text-2xl font-bold text-white">Galerie photos</h2>
                <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 [scrollbar-width:none]">
                  {gallery.map((src, index) => <button key={src} type="button" onClick={() => setPhotoIndex(index)} aria-label={`Agrandir la photo ${index+1} sur ${gallery.length}`} className="relative aspect-[4/3] w-[85%] shrink-0 snap-start overflow-hidden rounded-[22px] sm:w-[55%]"><img src={src} alt={`${event.name}, photo ${index+1}`} className="h-full w-full object-cover" /><span className="absolute bottom-3 right-3 rounded-full bg-[#130d1c]/80 px-3 py-1 text-xs text-white">{index+1} / {gallery.length}</span></button>)}
                </div>
              </section>}

              {/* Catégories de billets : présentation uniquement ; achat dans TicketModal */}
              {event.ticketTypes?.length > 0 && (
                <section data-event-reveal className="mb-9 sm:mb-12">
                  <h2 id="billetterie" className="scroll-mt-24 text-2xl font-bold text-white mb-4">Billets disponibles</h2>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {event.ticketTypes.map((tt) => (
                      <div key={tt.id} className={`relative overflow-hidden rounded-[22px] border bg-[#241a30] p-5 ${tt.soldOut ? 'border-white/10 opacity-65' : 'border-[#FF5C1A]/50'}`}>
                        <div className="pointer-events-none absolute -left-2 top-[45%] h-4 w-4 rounded-full border border-[#FF5C1A]/50 bg-[#130d1c]" />
                        <div className="pointer-events-none absolute -right-2 top-[45%] h-4 w-4 rounded-full border border-[#FF5C1A]/50 bg-[#130d1c]" />
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="text-lg font-bold text-white">{tt.name}</h3>
                          {tt.soldOut && <span className="rounded-full bg-white/10 px-2 py-1 text-xs font-bold text-[#c6bcd0]">Épuisé</span>}
                        </div>
                        {tt.description && <p className="mt-2 text-sm text-[#b9aec7]">{tt.description}</p>}
                        {tt.advantages && <p className="mt-2 text-sm text-[#e8d8ef]">{tt.advantages}</p>}
                        <div className="my-4 border-t border-dashed border-[#FF5C1A]/40" />
                        <p className="mb-4 text-xl font-bold text-[#FF5C1A]">{formatPrice(tt.price)}</p>
                        <button type="button" onClick={book} disabled={bookingBlocked || tt.soldOut || tt.active === false || tt.stock <= 0} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5C1A] px-4 py-3 font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#9f93ad]">
                          {bookingBlocked || tt.soldOut || tt.active === false || tt.stock <= 0 ? 'Indisponible' : 'Réserver ma place'} {!bookingBlocked && !tt.soldOut && tt.active !== false && tt.stock > 0 && <ChevronRight className="h-5 w-5" />}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* FAQ interactive : ne pas inventer de conditions propres à l'organisateur */}
              <h2 className="text-2xl font-bold text-white mb-4 sm:mb-6">Foire aux questions</h2>
              <div data-event-reveal className="space-y-3 mb-10 sm:mb-16">
                {[
                  { question: "Comment récupérer mon billet après l'achat ?", answer: 'Une fois ton paiement confirmé, retrouve ton billet directement dans la rubrique « Mes billets » de ton compte Looga. Tu pourras le présenter à l’entrée de l’événement grâce à son QR code.' },
                  { question: 'Puis-je payer avec Orange Money, Wave ou MTN MoMo ?', answer: 'Les moyens de paiement disponibles te sont présentés au moment de la réservation. Choisis simplement l’option qui te convient et suis les instructions pour finaliser ton achat en toute sécurité.' },
                  { question: 'Dois-je imprimer mon billet pour entrer ?', answer: 'Pas besoin d’imprimer ton billet ! Présente simplement ton QR code depuis ton téléphone à l’entrée de l’événement. Pense à augmenter la luminosité de ton écran pour faciliter le scan.' },
                ].map(({ question, answer }, i) => (
                  <div key={question} className="overflow-hidden rounded-xl border border-white/10 bg-[#21172c]">
                    <button type="button" aria-expanded={openFaq === i} onClick={() => setOpenFaq(openFaq === i ? null : i)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-[#eee7f4] transition hover:text-[#FF5C1A]">
                      {question}
                      <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${openFaq === i ? 'rotate-180 text-[#FF5C1A]' : 'text-[#a99ab9]'}`} />
                    </button>
                    {openFaq === i && <p className="px-5 pb-5 text-sm leading-relaxed text-[#c6bcd0]">{answer}</p>}
                  </div>
                ))}
              </div>

              {/* Événements similaires */}
              {similarEvents && similarEvents.length > 0 && (
                <>
                  <h2 className="text-2xl font-bold text-white mb-4 sm:mb-6">
                    Pourrait aussi t&apos;intéresser
                  </h2>
                  <div ref={similarCarouselRef} className="mb-9 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-3 [scrollbar-width:none] sm:mb-12">
                    {similarEvents.map((e) => (
                      <div key={e.id} className="flex w-[85%] shrink-0 snap-start flex-col sm:w-[48%]">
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
          </>}/>
      </main>
      <div className="pb-28 lg:pb-0"><PublicFooter /></div>

      {photoIndex !== null && <div role="dialog" aria-modal="true" aria-label="Galerie photos agrandie" className="fixed inset-0 z-[90] flex items-center justify-center bg-[#090510]/95 p-4" tabIndex={-1}>
        <button type="button" onClick={() => setPhotoIndex(null)} aria-label="Fermer la photo" className="absolute right-5 top-[max(1.25rem,env(safe-area-inset-top))] rounded-full bg-white/10 p-3 text-white"><X className="h-6 w-6" /></button>
        <button type="button" onClick={() => setPhotoIndex((photoIndex-1+gallery.length)%gallery.length)} aria-label="Photo précédente" className="absolute left-2 top-1/2 rounded-full bg-white/10 p-2 text-white sm:left-5"><ChevronLeft /></button>
        <img src={gallery[photoIndex]} alt={`${event.name}, photo ${photoIndex+1}`} className="max-h-[80vh] max-w-[calc(100vw-6rem)] object-contain" onTouchStart={(e) => setTouchStart(e.touches[0].clientX)} onTouchEnd={(e) => {if(touchStart!==null){const distance=e.changedTouches[0].clientX-touchStart;if(Math.abs(distance)>50)setPhotoIndex((photoIndex+(distance<0?1:-1)+gallery.length)%gallery.length);}setTouchStart(null);}} />
        <button type="button" onClick={() => setPhotoIndex((photoIndex+1)%gallery.length)} aria-label="Photo suivante" className="absolute right-2 top-1/2 rounded-full bg-white/10 p-2 text-white sm:right-5"><ChevronRight /></button>
        <span className="absolute bottom-[max(2rem,env(safe-area-inset-bottom))] text-sm text-white">{photoIndex+1} / {gallery.length}</span>
      </div>}

      {/* Ticket purchase modal */}
      {showModal && !bookingBlocked && <TicketModal event={event} onClose={() => setShowModal(false)} />}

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
