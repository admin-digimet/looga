'use client';
import Link from 'next/link';
import {
  RangeFields,
  empty,
  labels,
  keys,
  type Bounds,
} from '@/components/search/RangeFields';
import { ExperienceScope } from '@/components/experience/controls';
import { searchEvents } from '@/lib/api/events';
import { eventCardState } from '@/components/EventCard';
import { comparePrice } from '@/lib/experience/price-order';
import { EventMap } from '@/components/search/EventMap';
import { PublicHeader } from '@/components/PublicHeader';
import { PublicFooter } from '@/components/PublicFooter';

import { useQuery } from '@tanstack/react-query';
import { useVisitorLocation } from '@/hooks/useVisitorLocation';
import { getNearbyCandidates } from '@/lib/api/events';
import {
  nearbyEvents,
  NEARBY_RADII,
  DEFAULT_NEARBY_RADIUS,
  type NearbyRadius,
} from '../../../packages/event-ui/nearby';
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2, SlidersHorizontal } from 'lucide-react';
import {
  SearchFilters,
  CATEGORY_GROUPS,
} from '@/components/search/SearchFilters';
import { SearchResults } from '@/components/search/SearchResults';
import { publicPoint } from '@/lib/mapGroups';
import { eventDate } from '@/components/EventCard';
import { MobileSearchFilters } from '@/components/search/MobileSearchFilters';
import { useSearchEvents } from '@/hooks/useEvents';
import type { EventCategory } from '@/types';
import type { PeriodPreset, PricePreset, SortPreset } from '@/lib/api/events';

function parseList<T extends string>(v: string | null): T[] {
  if (!v) return [];
  return v.split(',').filter(Boolean) as T[];
}

function stringifyList(v: string[]): string | null {
  return v.length > 0 ? v.join(',') : null;
}

function SearchPageContent() {
  const params = useSearchParams();

  // État dérivé des query params
  const q = params.get('q') ?? '';
  const categories = parseList<EventCategory>(params.get('categories'));
  const cities = parseList<string>(params.get('cities'));
  const period = (params.get('period') as PeriodPreset) ?? 'all';
  const price = (params.get('price') as PricePreset) ?? 'all';
  const sort = (params.get('sort') as SortPreset) ?? 'date_asc';

  const location = useVisitorLocation();
  const [radius, setRadius] = useState<NearbyRadius>(DEFAULT_NEARBY_RADIUS);
  const bounds = { ...empty };
  for (const k of keys) bounds[k] = params.get(k) ?? '';
  const [draftBounds, setDraftBounds] = useState(empty);
  function matches(event: import('@/types').Event) {
    const day = event.date.slice(0, 10);
    if (
      (bounds.from && day < bounds.from) ||
      (bounds.until && (!day || day > bounds.until))
    )
      return false;
    if (!bounds.min && !bounds.max) return true;
    const s = eventCardState(event);
    return (
      !s.soldOut &&
      !s.cancelled &&
      !s.ended &&
      !s.postponed &&
      event.status !== 'closed' &&
      s.price !== null &&
      s.price >= Number(bounds.min) &&
      (!bounds.max || s.price <= Number(bounds.max))
    );
  }
  const [mapOpen, setMapOpen] = useState(false);
  const [nearbyLimit, setNearbyLimit] = useState(18);
  const nearby = location.status === 'ready' && location.position !== null;
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState<{
    categories: EventCategory[];
    cities: string[];
    period: PeriodPreset;
    price: PricePreset;
  }>({ categories: [], cities: [], period: 'all', price: 'all' });

  // Lock body scroll quand drawer mobile ouvert
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      const button = trigger.current;
      requestAnimationFrame(() => button?.focus());
    };
  }, [drawerOpen]);

  const updateUrl = useCallback(
    (next: {
      q?: string;
      categories?: EventCategory[];
      cities?: string[];
      period?: PeriodPreset;
      price?: PricePreset;
      sort?: SortPreset;
      bounds?: Bounds;
    }) => {
      const merged = new URLSearchParams(params.toString());
      if (next.q !== undefined)
        next.q ? merged.set('q', next.q) : merged.delete('q');
      if (next.categories !== undefined) {
        const v = stringifyList(next.categories);
        v ? merged.set('categories', v) : merged.delete('categories');
      }
      if (next.cities !== undefined) {
        const v = stringifyList(next.cities);
        v ? merged.set('cities', v) : merged.delete('cities');
      }
      if (next.period !== undefined) {
        next.period === 'all'
          ? merged.delete('period')
          : merged.set('period', next.period);
      }
      if (next.price !== undefined) {
        next.price === 'all'
          ? merged.delete('price')
          : merged.set('price', next.price);
      }
      if (next.sort !== undefined) {
        next.sort === 'date_asc'
          ? merged.delete('sort')
          : merged.set('sort', next.sort);
      }
      if (next.bounds)
        for (const k of keys) {
          if (next.bounds[k]) merged.set(k, next.bounds[k]);
          else merged.delete(k);
        }
      const qs = merged.toString();
      window.history.replaceState(null, '', qs ? `/search?${qs}` : '/search');
    },
    [params],
  );

  const trigger = useRef<HTMLButtonElement>(null);
  const openFilters = () => {
    setDraftBounds(bounds);
    setDraft({
      categories: [...categories],
      cities: [...cities],
      period,
      price,
    });
    setDrawerOpen(true);
  };
  const applyFilters = () => {
    updateUrl({ ...draft, bounds: draftBounds });
    setDrawerOpen(false);
  };
  const handleReset = useCallback(() => {
    location.clear();
    setMapOpen(false);
    window.history.replaceState(null, '', '/search');
  }, [location.clear]);

  const searchParams = useMemo(
    () => ({
      q,
      categories,
      cities,
      period,
      price,
      sort,
    }),
    [q, categories, cities, period, price, sort],
  );

  const priceMode =
    keys.some((k) => bounds[k]) ||
    sort === 'price_asc' ||
    sort === 'price_desc';
  // Stored minimum can include unavailable tickets. Compare live prices across pages.
  const byPrice = useQuery({
    queryKey: ['catalog-price', searchParams],
    enabled: priceMode && !nearby,
    staleTime: 30000,
    queryFn: async ({ signal }) => {
      const rows = new Map<string, import('@/types').Event>();
      let page: number | null = 1;
      while (page !== null) {
        const batch = await searchEvents({
          ...searchParams,
          sort: sort === 'date_desc' ? 'date_desc' : 'date_asc',
          signal,
          page,
          pageSize: 100,
        });
        for (const event of batch.data) rows.set(event.id, event);
        page = batch.nextPage;
      }
      return Array.from(rows.values(), (event) => {
        const state = eventCardState(event);
        const price =
          state.ended ||
          state.cancelled ||
          state.soldOut ||
          state.postponed ||
          event.status === 'closed'
            ? null
            : state.price;
        return { event, price };
      })
        .sort((a, b) =>
          !sort.startsWith('price')
            ? 0
            : comparePrice(a.price, b.price, sort === 'price_desc'),
        )
        .map((row) => row.event);
    },
  });
  const {
    data,
    isLoading,
    isError,
    isFetchNextPageError,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useSearchEvents(searchParams, !priceMode && !nearby);

  const candidates = useQuery({
    queryKey: ['nearby-candidates', q, categories, cities, period, price],
    queryFn: ({ signal }) =>
      getNearbyCandidates({ q, categories, cities, period, price }, signal),
    enabled: nearby || mapOpen,
    gcTime: 0,
    staleTime: 0,
  });
  const ranked = useMemo(
    () =>
      nearby &&
      location.position &&
      !candidates.isFetching &&
      !candidates.isError &&
      candidates.data
        ? nearbyEvents(candidates.data, location.position, radius).map(
            ({ event, distanceKm }) => ({ ...event, distanceKm }),
          )
        : [],
    [
      nearby,
      location.position,
      candidates.isFetching,
      candidates.isError,
      candidates.data,
      radius,
    ],
  );
  useEffect(() => setNearbyLimit(18), [q, params, radius, nearby]);
  const unique = new Map(
    data?.pages.flatMap((p) => p.data).map((event) => [event.id, event]),
  );
  const ordered = (nearby ? ranked : (byPrice.data ?? [])).filter(matches);
  const events =
    nearby || priceMode
      ? ordered.slice(0, nearbyLimit)
      : Array.from(unique.values());
  const total =
    nearby || priceMode ? ordered.length : (data?.pages[0]?.total ?? 0);

  const mapRows = useMemo(
    () =>
      (nearby ? ranked : (candidates.data ?? []))
        .filter(publicPoint)
        .filter(matches),
    [nearby, ranked, candidates.data, params],
  );
  // Per history entry, so different searches and tabs never share the target.
  const restore = useRef(false);
  useEffect(() => {
    const saved = history.state?.loogaCard;
    if (!saved || saved.search !== window.location.search || restore.current)
      return;
    if (priceMode && nearbyLimit < saved.limit) {
      setNearbyLimit(saved.limit);
      return;
    }
    const anchor = document.getElementById(saved.id);
    if (!anchor) {
      if (
        !priceMode &&
        hasNextPage &&
        !isFetchingNextPage &&
        !isFetchNextPageError &&
        events.length < saved.limit
      )
        void fetchNextPage();
      return;
    }
    restore.current = true;
    requestAnimationFrame(() => {
      if (anchor.isConnected) anchor.scrollIntoView({ block: 'center' });
    });
  }, [
    events,
    priceMode,
    nearbyLimit,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  ]);

  const chips = [
    ...keys
      .filter((k) => bounds[k])
      .map((k) => ({
        label: labels[k] + ' ' + bounds[k],
        remove: () => updateUrl({ bounds: { ...bounds, [k]: '' } }),
      })),
    ...(q ? [{ label: q, remove: () => updateUrl({ q: '' }) }] : []),
    ...cities.map((city) => ({
      label: city,
      remove: () => updateUrl({ cities: cities.filter((c) => c !== city) }),
    })),
    ...CATEGORY_GROUPS.filter((g) =>
      g.keys.some((k) => categories.includes(k)),
    ).map((g) => ({
      label: g.label,
      remove: () =>
        updateUrl({
          categories: categories.filter((k) => !g.keys.includes(k)),
        }),
    })),
    ...(period === 'all'
      ? []
      : [
          {
            label:
              {
                month: 'Ce mois-ci',
                today: 'Aujourd’hui',
                week: 'Cette semaine',
                tonight: 'Ce soir',
                weekend: 'Ce week-end',
              }[period] ?? period,
            remove: () => updateUrl({ period: 'all' }),
          },
        ]),
    ...(price === 'all'
      ? []
      : [
          {
            label: price === 'free' ? 'Gratuit' : 'Payant',
            remove: () => updateUrl({ price: 'all' }),
          },
        ]),
    ...(nearby ? [{ label: radius + ' km', remove: location.clear }] : []),
  ];
  const activeFiltersCount = chips.length;

  const concertKeys = CATEGORY_GROUPS[1].keys;
  const partyKeys = CATEGORY_GROUPS[0].keys;
  const matchesGroup = (keys: EventCategory[]) =>
    categories.length === keys.length &&
    keys.every((key) => categories.includes(key));
  const quickFilters = [
    {
      label: 'Tous',
      active:
        !keys.some((k) => bounds[k]) &&
        period === 'all' &&
        price === 'all' &&
        categories.length === 0 &&
        cities.length === 0 &&
        !q &&
        !nearby,
      action: handleReset,
    },
    {
      label: 'Ce soir',
      active: period === 'tonight',
      action: () =>
        updateUrl({ period: period === 'tonight' ? 'all' : 'tonight' }),
    },
    {
      label: 'Ce week-end',
      active: period === 'weekend',
      action: () =>
        updateUrl({ period: period === 'weekend' ? 'all' : 'weekend' }),
    },
    {
      label: 'Gratuit',
      active: price === 'free',
      action: () => updateUrl({ price: price === 'free' ? 'all' : 'free' }),
    },
    {
      label: 'Concerts',
      active: matchesGroup(concertKeys),
      action: () =>
        updateUrl({ categories: matchesGroup(concertKeys) ? [] : concertKeys }),
    },
    {
      label: 'Soirées',
      active: matchesGroup(partyKeys),
      action: () =>
        updateUrl({ categories: matchesGroup(partyKeys) ? [] : partyKeys }),
    },
  ];

  return (
    <ExperienceScope>
      <div className="catalog min-h-screen flex flex-col">
        <PublicHeader />
        <main
          onClickCapture={(e) => {
            const card = (e.target as Element).closest('article.ux-card a');
            if (card && !nearby)
              history.replaceState(
                {
                  ...history.state,
                  loogaCard: {
                    search: window.location.search,
                    id: card.id,
                    limit: events.length,
                  },
                },
                '',
              );
          }}
          className="mx-auto w-full max-w-[1400px] flex-1 px-4 pb-10 pt-10 md:px-8 md:pb-16 md:pt-14"
        >
          <div className="mb-7">
            <h1>
              {cities.length
                ? 'Événements à ' + cities.join(', ')
                : 'Explorer les événements'}
            </h1>
            <div
              className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-2 md:mx-0 md:flex-wrap md:px-0"
              aria-label="Filtres rapides"
            >
              {quickFilters
                .filter((f) => f.label !== 'Tous' || !chips.length)
                .map((filter) => (
                  <button
                    key={filter.label}
                    type="button"
                    onClick={filter.action}
                    aria-pressed={filter.active}
                    className={`shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${filter.active ? 'border-[#622CBD] bg-[#622CBD] text-white' : 'border-[#cfc6da] bg-[#FFFFFF] text-[#261B31] hover:border-[#622CBD]/70'}`}
                  >
                    {filter.label}
                  </button>
                ))}
              <button
                type="button"
                aria-pressed={nearby}
                onClick={
                  nearby || location.status === 'requesting'
                    ? location.clear
                    : location.request
                }
                className="shrink-0 rounded-full border border-[#622CBD] px-4 py-2.5 text-sm font-semibold"
              >
                {nearby
                  ? 'Désactiver la proximité'
                  : location.status === 'requesting'
                    ? 'Annuler la localisation'
                    : 'À proximité'}
              </button>
            </div>
            {location.status === 'requesting' && (
              <p role="status" className="mt-2 text-sm">
                Localisation en cours…
              </p>
            )}
            {(location.status === 'denied' ||
              location.status === 'unavailable') && (
              <p role="status" className="mt-2 text-sm">
                Position indisponible. Réessaie ou choisis une ville dans les
                filtres.
              </p>
            )}
            {nearby && (
              <h2 className="mt-4 font-bold">
                À proximité de vous · à vol d’oiseau
              </h2>
            )}
            {nearby && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="text-sm">Rayon :</span>
                {NEARBY_RADII.map((r) => (
                  <button
                    type="button"
                    key={r}
                    aria-pressed={radius === r}
                    onClick={() => setRadius(r)}
                    className={`rounded-full border px-3 py-2 text-sm ${radius === r ? 'bg-[#622CBD] text-white' : 'border-[#cfc6da]'}`}
                  >
                    {r} km
                  </button>
                ))}
                <span className="text-xs text-[#665B70]">
                  Distance à vol d’oiseau
                </span>
              </div>
            )}
          </div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap gap-2">
              {chips.map(({ label, remove }, i) => (
                <button
                  key={i}
                  onClick={remove}
                  aria-label={'Retirer ' + label}
                  className="max-w-full rounded-full bg-[#f1e9ff] px-4 text-sm [overflow-wrap:anywhere]"
                >
                  {label} ×
                </button>
              ))}
              {!!chips.length && (
                <button onClick={handleReset} className="text-sm underline">
                  Tout effacer
                </button>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mb-4">
            <button
              type="button"
              ref={trigger}
              aria-haspopup="dialog"
              aria-expanded={drawerOpen}
              onClick={openFilters}
              className="inline-flex items-center gap-2 rounded-full border border-[#cfc6da] px-4 py-2 text-sm lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" /> Filtres{' '}
              {activeFiltersCount > 0 && `(${activeFiltersCount})`}
            </button>
            <button
              type="button"
              className="rounded-full border px-4 py-2 min-h-12"
              aria-expanded={mapOpen}
              onClick={() => setMapOpen((v) => !v)}
            >
              <span className="sm:hidden">{mapOpen ? 'Liste' : 'Carte'}</span>
              <span className="max-sm:hidden">
                {mapOpen ? 'Revenir à la liste' : 'Afficher la carte'}
              </span>
            </button>
          </div>
          {mapOpen &&
            (candidates.isError ? (
              <p>Carte indisponible.</p>
            ) : candidates.isPending || candidates.isFetching ? (
              <p>Chargement de la carte…</p>
            ) : mapRows.length ? (
              <EventMap events={mapRows} />
            ) : (
              <p>Aucun événement avec une position publique.</p>
            ))}
          <div className="flex flex-col gap-6 lg:flex-row">
            <div className="hidden lg:block">
              <SearchFilters
                extra={
                  <RangeFields
                    value={bounds}
                    onChange={(bounds) => updateUrl({ bounds })}
                  />
                }
                categories={categories}
                cities={cities}
                period={period}
                price={price}
                onChange={updateUrl}
                onReset={handleReset}
              />
            </div>
            {mapOpen && mapRows.length > 0 ? (
              <div className="min-w-0 flex-1">
                <h2>
                  {mapRows.length} événement{mapRows.length > 1 ? 's' : ''} avec
                  lieu public
                </h2>
                <p className="exp-muted">
                  Sélectionne un repère ou un lieu dans la liste accessible.
                </p>
                <ul className="divide-y divide-[#ded6e5]">
                  {mapRows.map((e) => (
                    <li key={e.id}>
                      <Link
                        className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 py-3"
                        href={'/events/' + encodeURIComponent(e.id)}
                      >
                        <strong>{e.name}</strong>
                        <span>
                          {[e.location, eventDate(e)]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <SearchResults
                events={events}
                total={total}
                nearby={nearby}
                isLoading={
                  nearby
                    ? candidates.isFetching
                    : priceMode
                      ? byPrice.isLoading
                      : isLoading
                }
                isError={
                  nearby
                    ? candidates.isError
                    : priceMode
                      ? byPrice.isError
                      : isError
                }
                isFetchNextPageError={!nearby && isFetchNextPageError}
                hasNextPage={
                  nearby || priceMode
                    ? nearbyLimit < ordered.length
                    : !!hasNextPage
                }
                isFetchingNextPage={!nearby && isFetchingNextPage}
                sort={sort}
                onSortChange={(s) => updateUrl({ sort: s })}
                onLoadMore={() => {
                  if (nearby || priceMode) setNearbyLimit((n) => n + 18);
                  else void fetchNextPage();
                }}
                emptyHint={
                  !chips.length
                    ? 'Le catalogue est vide pour le moment.'
                    : chips.length > 1
                      ? 'Retire un filtre ou utilise « Tout effacer ».'
                      : q
                        ? 'Vérifie l’orthographe ou efface la recherche.'
                        : cities.length || nearby
                          ? 'Change de ville ou élargis la zone.'
                          : bounds.from || bounds.until || period !== 'all'
                            ? 'Élargis la période.'
                            : 'Retire le filtre pour voir les autres événements.'
                }
                activeFiltersCount={activeFiltersCount}
              />
            )}
          </div>
        </main>
        {drawerOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/75 lg:hidden"
            onClick={(e) => {
              if (e.target === e.currentTarget) setDrawerOpen(false);
            }}
          >
            <dialog
              ref={(el) => {
                if (el && !el.open) el.showModal();
              }}
              onCancel={() => setDrawerOpen(false)}
              onClick={(e) => {
                if (e.target === e.currentTarget) setDrawerOpen(false);
              }}
              aria-modal="true"
              aria-label="Filtres des événements"
              className="fixed inset-x-0 top-auto bottom-0 w-full max-w-none flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-[#cfc6da] bg-[#FFFFFF] shadow-2xl"
            >
              <MobileSearchFilters
                extra={
                  <RangeFields value={draftBounds} onChange={setDraftBounds} />
                }
                categories={draft.categories}
                cities={draft.cities}
                period={draft.period}
                price={draft.price}
                onChange={(patch) =>
                  setDraft((current) => ({ ...current, ...patch }))
                }
                onReset={() => {
                  setDraftBounds(empty);
                  setDraft({
                    categories: [],
                    cities: [],
                    period: 'all',
                    price: 'all',
                  });
                }}
                onClose={() => setDrawerOpen(false)}
                onApply={applyFilters}
              />
            </dialog>
          </div>
        )}
        <PublicFooter />
      </div>
    </ExperienceScope>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F7FA] flex items-center justify-center">
          <Loader2 className="w-10 h-10 text-[#622CBD] animate-spin" />
        </div>
      }
    >
      <SearchPageContent />
    </Suspense>
  );
}
