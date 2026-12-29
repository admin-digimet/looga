'use client';
import { RecommendationPreferences } from '../profile/RecommendationPreferences';
import { guest } from '@/hooks/useRecommendationPreferences';
import { useQuery } from '@tanstack/react-query';
import { EventCard } from '@/components/EventCard';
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
  discovery, children,
}: {
  discovery: Event[]; children: (feature: Event|undefined, picks:Event[]) => React.ReactNode;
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
  const events = diversifyRecommendations(
    publicRecommendations(query.data ?? [], asOf, profile),
    profile,
    asOf,
  ).map((x) => x.event);

  const feature = events.find((event) => event.image);
  const picks = discovery.filter(e=>e.id!==feature?.id).slice(0,8);
  const taken = new Set([feature?.id,...picks.map(e=>e.id)]);
  return (
    <>
      {children(feature,picks)}
      <section
        aria-labelledby="home-recommendations-title"
        className="mx-auto max-w-[1400px] px-5 md:px-9 pb-12"
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2
              id="home-recommendations-title"
              className="font-heading text-2xl md:text-3xl font-extrabold"
            >
              La sélection Looga
            </h2>
            <p className="mt-2 text-sm text-[#665B70]">
              {personalized
                ? 'Des sorties selon tes préférences.'
                : 'Des événements à découvrir en ce moment.'}
            </p>
          </div>
        </div>
        <details className="mb-4">
          <summary className="cursor-pointer text-sm font-semibold text-[#622CBD]">
            Mes préférences
          </summary>
          <div className="text-white">
            <RecommendationPreferences />
          </div>
        </details>
        {events.length === (feature ? 1 : 0) &&
          !query.isPending &&
          !query.isError && <p>Aucune sortie disponible pour le moment.</p>}
        {query.isPending ? (
          <p role="status" className="text-sm text-[#665B70]">
            Chargement des recommandations…
          </p>
        ) : query.isError ? (
          <div role="status" className="text-sm text-[#665B70]">
            Recommandations indisponibles.{' '}
            <button
              type="button"
              onClick={() => void query.refetch()}
              className="underline"
            >
              Réessayer
            </button>
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3">
            {events
              .filter((e) => !taken.has(e.id))
              .map((event) => (
                <div
                  key={event.id}
                  className="w-[76%] max-w-[300px] sm:w-[280px] shrink-0 snap-start"
                >
                  <EventCard portrait event={event} />
                </div>
              ))}
          </div>
        )}
      </section>
    </>
  );
}
