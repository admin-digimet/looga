'use client';

import Link from 'next/link';
import { formatDistance } from '../../../packages/event-ui/nearby';
import { SearchX, Loader2 } from 'lucide-react';
import { EventCard } from '@/components/EventCard';
import { EventCardSkeleton } from '@/components/EventCardSkeleton';
import type { Event } from '@/types';
import type { SortPreset } from '@/lib/api/events';

const SORT_OPTIONS: { key: SortPreset; label: string }[] = [
  { key: 'date_asc', label: 'Date (prochains)' },
  { key: 'date_desc', label: 'Date (derniers)' },
  { key: 'price_asc', label: 'Prix (croissant)' },
  { key: 'price_desc', label: 'Prix (décroissant)' },
];

interface Props {
  events: Event[];
  total: number;
  isLoading: boolean;
  isError: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  sort: SortPreset;
  onSortChange: (s: SortPreset) => void;
  onLoadMore: () => void;
  onResetFilters: () => void;
  onOpenFilters?: () => void; // pour mobile drawer
  activeFiltersCount: number;
  nearby?: boolean;
}

export function SearchResults({
  events,
  total,
  isLoading,
  isError,
  isFetchNextPageError,
  hasNextPage,
  isFetchingNextPage,
  sort,
  onSortChange,
  onLoadMore,
  onResetFilters,
  onOpenFilters,
  activeFiltersCount,
  nearby = false,
}: Props) {
  return (
    <div className="flex-1 min-w-0">
      {/* Header — compteur + tri + bouton filtres mobile */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          {onOpenFilters && (
            <button
              type="button"
              onClick={onOpenFilters}
              className="lg:hidden inline-flex items-center gap-2 px-4 py-2 border border-[#cfc6da] rounded-full text-sm font-semibold text-[#665B70] hover:border-orange"
            >
              Filtres
              {activeFiltersCount > 0 && (
                <span className="ml-1 inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#622CBD] text-white text-[11px] font-bold">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          )}
          <p role="status" className="text-sm text-[#665B70]">
            {isError && !events.length
              ? 'Résultats indisponibles'
              : isLoading
                ? 'Recherche en cours…'
                : `${total.toLocaleString('fr-FR')} ${total > 1 ? 'événements trouvés' : 'événement trouvé'}`}
          </p>
        </div>

        {nearby ? (
          <span className="text-sm text-[#665B70]">
            Du plus proche au plus éloigné
          </span>
        ) : (
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-[#665B70]">Trier par</span>
            <select
              value={sort}
              onChange={(e) => onSortChange(e.target.value as SortPreset)}
              className="border border-[#cfc6da] rounded-lg px-3 py-1.5 text-sm font-semibold text-[#665B70] bg-[#FFFFFF] outline-none focus:border-orange cursor-pointer"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {/* Body */}
      {isError && events.length === 0 ? (
        <div className="text-center py-20">
          <p className="text-[#665B70] mb-4">Une erreur est survenue.</p>
          <button
            type="button"
            onClick={onResetFilters}
            className="border border-[#cfc6da] text-[#665B70] font-semibold py-2 px-6 rounded-lg hover:bg-white/10"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : isLoading ? (
        <div className="looga-card-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      ) : events.length === 0 ? (
        <div className="text-center py-20">
          <div className="relative mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-[22px] bg-[#FFFFFF]">
            <span
              className="absolute left-2 top-2 h-3 w-3 rounded-full bg-[#622CBD]/40"
              aria-hidden="true"
            />
            <span
              className="absolute bottom-3 right-3 h-2.5 w-2.5 rounded-full bg-[#622CBD]/70"
              aria-hidden="true"
            />
            <SearchX className="h-10 w-10 text-[#622CBD]" aria-hidden="true" />
          </div>
          <h3 className="font-heading text-xl font-extrabold text-[#261B31] mb-2">
            Pas de sortie par ici… pour l’instant !
          </h3>
          <p className="text-sm text-[#665B70] mb-6 max-w-sm mx-auto">
            Essaie une autre date ou élargis la zone de recherche.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-block bg-[#622CBD] text-white font-bold py-3 px-7 rounded-xl hover:opacity-90"
          >
            Retirer les filtres et voir tous les événements
          </button>
          <div className="mt-4 flex flex-wrap justify-center gap-3 text-[#622cbd]">
            <Link className="px-3 py-3 underline" href="/search?period=weekend">
              Ce week-end
            </Link>
            <Link className="px-3 py-3 underline" href="/search?price=free">
              Événements gratuits
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="looga-card-grid">
            {events.map((event) =>
              nearby ? (
                <div key={event.id} className="min-w-0">
                  <p className="mb-1 text-sm font-semibold text-[#261B31]">
                    {formatDistance(event.distanceKm ?? NaN)}
                  </p>
                  <EventCard event={event} />
                </div>
              ) : (
                <EventCard key={event.id} event={event} />
              ),
            )}
          </div>
          <div className="mt-8 flex flex-col items-center gap-3">
            {(hasNextPage || isFetchNextPageError) && (
              <>
                {isFetchNextPageError && (
                  <p role="alert" className="mb-4 text-sm text-[#665B70]">
                    Impossible de charger les événements suivants. Les
                    événements déjà affichés sont conservés.
                  </p>
                )}
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isFetchingNextPage}
                  aria-busy={isFetchingNextPage}
                  className="inline-flex items-center gap-2 border border-[#622CBD] text-[#622CBD] font-semibold py-3 px-8 rounded-xl hover:bg-[#622CBD] hover:text-white disabled:opacity-50"
                >
                  {isFetchingNextPage && (
                    <Loader2
                      className="w-4 h-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  {isFetchingNextPage
                    ? 'Chargement…'
                    : isFetchNextPageError
                      ? 'Réessayer le chargement'
                      : 'Voir plus d’événements'}
                </button>
              </>
            )}
            <p className="text-xs text-[#665B70]">
              {events.length} sur {total} événement{total > 1 ? 's' : ''}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
