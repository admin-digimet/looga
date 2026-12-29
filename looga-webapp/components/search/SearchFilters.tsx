'use client';

import { X, RotateCcw } from 'lucide-react';
import type { EventCategory } from '@/types';
import { CATEGORY_GROUPS as SHARED_GROUPS } from '../../../packages/event-ui/category-catalog';
import type { PricePreset, PeriodPreset } from '@/lib/api/events';

// Regroupement d'affichage uniquement : les catégories historiques restent dans la base.
// Chaque sélection envoie les identifiants historiques à l'API de recherche.
export const CATEGORY_GROUPS: { label: string; keys: EventCategory[] }[] = SHARED_GROUPS.map(g=>({label:g.label,keys:[...g.keys]}));

import { CITIES as POPULAR_CITIES } from '../../../packages/event-ui/city-catalog';

const PERIOD_OPTIONS: { key: PeriodPreset; label: string }[] = [
  { key: 'all',     label: 'À tout moment' },
  { key: 'today',   label: "Aujourd'hui" },
  { key: 'tonight', label: 'Ce soir' },
  { key: 'week',    label: 'Cette semaine' },
  { key: 'weekend', label: 'Ce week-end' },
];

const PRICE_OPTIONS: { key: PricePreset; label: string }[] = [
  { key: 'all',  label: 'Tous les prix' },
  { key: 'free', label: 'Gratuit' },
  { key: 'paid', label: 'Payant' },
];

interface Props { extra?: React.ReactNode;
  categories: EventCategory[];
  cities: string[];
  period: PeriodPreset;
  price: PricePreset;
  onChange: (next: { categories?: EventCategory[]; cities?: string[]; period?: PeriodPreset; price?: PricePreset }) => void;
  onReset: () => void;
  onClose?: () => void; // Drawer mobile
}

export function SearchFilters({extra,
  categories,
  cities,
  period,
  price,
  onChange,
  onReset,
  onClose,
}: Props) {
  const toggleCategoryGroup = (keys: EventCategory[]) => {
    const active = keys.every((key) => categories.includes(key));
    const next = active
      ? categories.filter((key) => !keys.includes(key))
      : Array.from(new Set([...categories, ...keys]));
    onChange({ categories: next });
  };

  const toggleCity = (city: string) => {
    const next = cities.includes(city)
      ? cities.filter((c) => c !== city)
      : [...cities, city];
    onChange({ cities: next });
  };

  const activeCount =
    CATEGORY_GROUPS.filter((group) => group.keys.some((key) => categories.includes(key))).length + cities.length + (period !== 'all' ? 1 : 0) + (price !== 'all' ? 1 : 0);

  return (
    <aside className="bg-[#FFFFFF] border border-[#cfc6da] rounded-2xl p-4 lg:p-5 lg:sticky lg:top-24 w-full lg:w-[280px] shrink-0 max-h-[calc(100vh-7rem)] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#5a386a_#FFFFFF] [&::-webkit-scrollbar]:w-[5px] [&::-webkit-scrollbar-track]:bg-[#FFFFFF] [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[#5a386a] hover:[&::-webkit-scrollbar-thumb]:bg-[#622CBD]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-heading font-extrabold text-[#261B31] text-lg">Filtres</h3>
        <div className="flex items-center gap-2">
          {onClose && activeCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#622CBD] hover:underline"
            >
              <RotateCcw className="w-3 h-3" /> Réinitialiser
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="lg:hidden p-1 hover:bg-white/10 rounded-full"
              aria-label="Fermer les filtres"
            >
              <X className="w-5 h-5 text-[#665B70]" />
            </button>
          )}
        </div>
      </div>

      {/* Période */}
      {extra}
        <section className="mb-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#665B70] mb-3">Période</h4>
        <div className="space-y-1">
          {PERIOD_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex items-center gap-2.5 py-1 cursor-pointer group"
            >
              <input
                type="radio"
                name="period"
                checked={period === opt.key}
                onChange={() => onChange({ period: opt.key })}
                className="w-4 h-4 accent-[#622CBD] cursor-pointer"
              />
              <span className="text-sm text-[#665B70] group-hover:text-[#261B31]">{opt.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Prix */}
      <section className="mb-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#665B70] mb-3">Prix</h4>
        <div className="space-y-1">
          {PRICE_OPTIONS.map((opt) => (
            <label
              key={opt.key}
              className="flex items-center gap-2.5 py-1 cursor-pointer group"
            >
              <input
                type="radio"
                name="price"
                checked={price === opt.key}
                onChange={() => onChange({ price: opt.key })}
                className="w-4 h-4 accent-[#622CBD] cursor-pointer"
              />
              <span className="text-sm text-[#665B70] group-hover:text-[#261B31]">{opt.label}</span>
            </label>
          ))}
        </div>
      </section>

      {/* Catégories */}
      <section className="mb-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#665B70] mb-3">
          Catégories {categories.length > 0 && <span className="text-[#622CBD]">({CATEGORY_GROUPS.filter((group) => group.keys.some((key) => categories.includes(key))).length})</span>}
        </h4>
        <div className="space-y-1">
          {CATEGORY_GROUPS.map((group) => {
            const selected = group.keys.every((key) => categories.includes(key));
            const partiallySelected = !selected && group.keys.some((key) => categories.includes(key));
            return (
              <label key={group.label} className="flex items-center gap-2.5 py-1.5 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={selected}
                  ref={(el) => { if (el) el.indeterminate = partiallySelected; }}
                  onChange={() => toggleCategoryGroup(group.keys)}
                  className="w-4 h-4 accent-[#622CBD] rounded cursor-pointer"
                />
                <span className="text-sm text-[#665B70] group-hover:text-[#261B31]">{group.label}</span>
              </label>
            );
          })}
        </div>
      </section>

      {/* Villes */}
      <section>
        <h4 className="text-xs font-bold uppercase tracking-wider text-[#665B70] mb-3">
          Villes {cities.length > 0 && <span className="text-[#622CBD]">({cities.length})</span>}
        </h4>
        <div className="flex flex-wrap gap-2">
          {POPULAR_CITIES.map((city) => {
            const active = cities.includes(city);
            return (
              <button
                key={city}
                type="button"
                onClick={() => toggleCity(city)}
                aria-pressed={active}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-[#622CBD] text-white border-[#622CBD]'
                    : 'bg-[#FFFFFF] text-[#665B70] border-[#cfc6da] hover:border-orange/50'
                }`}
              >
                {city}
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
