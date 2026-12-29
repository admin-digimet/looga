'use client';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { searchEvents } from '@/lib/api/events';
import Link from 'next/link';

export function Suggestions({
  term,
  cities,
  recent,
  choose,
  clear,
}: {
  term: string;
  cities: string;
  recent: string[];
  choose: (q: string) => void;
  clear: () => void;
}) {
  const [debounced, set] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => set(term), 320);
    return () => clearTimeout(timer);
  }, [term]);
  const query = useQuery({
    queryKey: ['suggest', debounced, cities],
    enabled: debounced.length >= 2 && debounced === term,
    retry: false,
    staleTime: 30000,
    queryFn: ({ signal }) =>
      searchEvents({
        q: debounced,
        cities: cities.split(',').filter(Boolean),
        pageSize: 4,
        signal,
      }),
  });
  if (term.length < 2 && !recent.length) return null;
  return (
    <div className="suggestions" aria-label="Suggestions">
      {term.length < 2 ? (
        <>
          <span>Recherches récentes</span>
          {recent.map((v) => (
            <button key={v} type="button" onClick={() => choose(v)}>
              {v}
            </button>
          ))}
          <button type="button" onClick={clear}>
            Effacer l’historique
          </button>
        </>
      ) : query.isError ? (
        <p role="status">Suggestions indisponibles</p>
      ) : term !== debounced || query.isPending ? (
        <p role="status">Recherche…</p>
      ) : query.data.data.length ? (
        query.data.data.map((e) => (
          <Link key={e.id} href={'/events/' + encodeURIComponent(e.id)}>
            {e.name} · {e.secretLocation ? 'Lieu secret' : e.city || e.date}
          </Link>
        ))
      ) : (
        <p role="status">Aucune suggestion. Essaie une catégorie.</p>
      )}
    </div>
  );
}
