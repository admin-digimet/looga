'use client';
import { RecommendationPreferences } from '../profile/RecommendationPreferences';
import { guest } from '@/hooks/useRecommendationPreferences';
import { useQuery } from '@tanstack/react-query';
import { useVisitorLocation } from '@/hooks/useVisitorLocation';
import { nearbyEvents } from '../../../packages/event-ui/nearby';
import { getEventPeriodBounds } from '../../../packages/event-time';
import { EventCard, eventCardState } from '@/components/EventCard';
import { getRecommendationCandidates } from '@/lib/api/events';
import { useRecommendationPreferences } from '@/hooks/useRecommendationPreferences';
import { publicRecommendations } from '../../../packages/event-ui/public-recommendations';

import { diversifyRecommendations } from '../../../packages/event-ui/recommendation-diversity';
import { useSavedStore } from '@/lib/store/savedStore';
import { useAuthStore } from '@/lib/store/authStore';
import { favoriteAffinity } from '../../../packages/event-ui/favorite-affinity';
import { preferenceKey } from '../../../packages/event-ui/visitor-preferences';
import { getPurchaseSignals } from '@/lib/api/favorites';
import { purchaseAffinity } from '../../../packages/event-ui/purchase-affinity';
import type { Event } from '@/types';
export function Recommendations({
  discovery,
  children,
}: {
  discovery: Event[];
  children: (
    feature: Event | undefined,
    picks: Event[],
    preferredCity?: string,
  ) => React.ReactNode;
}) {
  const { preferences, ready, accountKey } = useRecommendationPreferences();
  const accountId = useAuthStore((s) =>
    !s.isLoading && s.isAuthenticated ? (s.user?.id ?? null) : null,
  );
  const favoriteIds = useSavedStore((s) => s.saved);
  const favoriteKey = useSavedStore((s) => s.scopeKey);
  const favoriteReady = useSavedStore((s) => s.ready);
  const query = useQuery({
    queryKey: ['public-recommendation-candidates'],
    queryFn: ({ signal }) => getRecommendationCandidates(signal),
    staleTime: 30000,
    refetchOnMount: 'always',
  });
  const purchaseConsent =
    !!accountId &&
    ready &&
    accountKey === preferenceKey(accountId) &&
    preferences.enabled &&
    preferences.usePurchases;
  const purchases = useQuery({
    queryKey: ['recommendation-purchases', purchaseConsent ? accountId : null],
    queryFn: ({ signal }) => getPurchaseSignals(accountId!, signal),
    enabled: purchaseConsent,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: 'always',
    retry: false,
  });
  const purchaseProfile = purchaseAffinity(
    purchaseConsent && purchases.isSuccess ? purchases.data : [],
    purchaseConsent,
  );
  const favoriteCategories = favoriteAffinity({
    accountId,
    preferenceKey: accountKey,
    expectedPreferenceKey: accountId ? preferenceKey(accountId) : guest,
    scopeKey: favoriteKey,
    ready: ready && favoriteReady,
    consent: preferences.enabled && preferences.useFavorites,
    ids: favoriteIds,
    events: query.data ?? [],
  });
  const personalized =
    ready &&
    preferences.enabled &&
    (preferences.categories.length > 0 ||
      preferences.cities.length > 0 ||
      favoriteCategories.length > 0 ||
      purchaseProfile.purchaseCategories.length > 0);
  const asOf = new Date().toISOString();
  const profile = {
    enabled: personalized,
    categories: personalized ? preferences.categories : [],
    cities: personalized ? preferences.cities : [],
    favoriteCategories,
    ...purchaseProfile,
  };
  const location = useVisitorLocation();
  const ranked = publicRecommendations(query.data ?? [], asOf, profile);
  const pool = ranked.map((row) => row.event);
  const events = diversifyRecommendations(ranked, profile, asOf).map(
    (x) => x.event,
  );

  const feature = events.find((event) => event.image);
  const taken = new Set([feature?.id]);
  function take(source: Event[], limit: number) {
    const group: Event[] = [];
    for (const e of source) {
      if (taken.has(e.id)) continue;
      taken.add(e.id);
      group.push(e);
      if (group.length === limit) break;
    }
    return group;
  }
  const picks = take(discovery, 4);
  const local = location.position
    ? take(
        nearbyEvents(
          pool.filter((e) => !e.secretLocation),
          location.position,
          10,
        ).map((row) => row.event),
        4,
      )
    : [];
  const selection = take(events, 4);
  const weekend = getEventPeriodBounds('weekend', asOf);
  const groups: [string, Event[]][] = [
    ['Près de toi · 10 km', local],
    [
      'Ce week-end',
      take(
        pool.filter(
          (e) =>
            e.startAt &&
            weekend?.gte &&
            weekend.lt &&
            e.startAt >= weekend.gte &&
            e.startAt < weekend.lt,
        ),
        4,
      ),
    ],
    [
      'Événements gratuits',
      take(
        pool.filter((e) => {
          const state = eventCardState(e);
          return state.price === 0 && !state.mixed && !state.soldOut;
        }),
        4,
      ),
    ],
    [
      'Les plus consultés',
      take(
        pool
          .filter((e) => (e.viewsCount ?? 0) > 0)
          .sort((a, b) => b.viewsCount! - a.viewsCount!),
        4,
      ),
    ],
  ];
  return (
    <>
      {children(
        feature,
        picks,
        personalized ? preferences.cities[0] : undefined,
      )}
      <div className="mx-auto max-w-[1400px] px-5 md:px-9 pb-12 grid gap-8">
        <div className="flex flex-wrap items-center gap-5">
          <details className="min-w-0">
            <summary className="cursor-pointer py-3 font-semibold text-[#622CBD]">
              Mes préférences
            </summary>
            <div className="text-white">
              <RecommendationPreferences />
            </div>
          </details>
          <button
            className="rounded-full bg-[#f1e9ff] px-5 font-semibold text-[#351850]"
            onClick={
              location.status === 'idle' ||
              location.status === 'denied' ||
              location.status === 'unavailable'
                ? location.request
                : location.clear
            }
          >
            {location.position
              ? 'Désactiver la proximité'
              : location.status === 'requesting'
                ? 'Annuler la localisation'
                : 'Près de toi'}
          </button>
          {['denied', 'unavailable'].includes(location.status) && (
            <p role="status">
              Position indisponible. Choisis une ville en haut de page.
            </p>
          )}
          {location.position && !local.length && (
            <p role="status">Aucune autre sortie à moins de 10 km.</p>
          )}
        </div>
        {query.isError && (
          <button onClick={() => query.refetch()}>
            Recharger les recommandations
          </button>
        )}
        {selection.length > 0 && (
          <section>
            <h2>La sélection Looga</h2>
            <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {selection.map((event) => (
                <EventCard portrait event={event} key={event.id} />
              ))}
            </div>
          </section>
        )}
        {groups.map(
          ([title, rows]) =>
            rows.length > 0 && (
              <section key={title} style={{ contentVisibility: 'auto' }}>
                <h2>{title}</h2>
                <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                  {rows.map((event) => (
                    <EventCard event={event} key={event.id} />
                  ))}
                </div>
              </section>
            ),
        )}
      </div>
    </>
  );
}
