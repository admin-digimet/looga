'use client'
import { useState } from 'react'
import { guest, useRecommendationPreferences } from '@/hooks/useRecommendationPreferences'
import { CATEGORY_GROUPS } from '../../../packages/event-ui/category-catalog'
import { CITIES, normalizeCity } from '../../../packages/event-ui/city-catalog'
import { type VisitorPreferences } from '../../../packages/event-ui/visitor-preferences'
export function RecommendationPreferences() {
  const model = useRecommendationPreferences()
  return model.error ? (
    <p role="status">Préférences indisponibles. Rechargez la page pour réessayer.</p>
  ) : model.ready ? (
    <Editor
      key={model.accountKey ?? 'unavailable'}
      anonymous={model.accountKey === guest}
      initial={model.preferences}
      save={model.save}
      reset={model.reset}
    />
  ) : null
}
function Editor({
  initial,
  save,
  reset,
  anonymous,
}: {
  anonymous: boolean
  initial: VisitorPreferences
  save: (v: VisitorPreferences) => Promise<boolean>
  reset: () => Promise<boolean>
}) {
  const [draft, setDraft] = useState(initial)
  const [message, setMessage] = useState('')

  const toggle = <T extends string>(values: T[], v: T) =>
    values.includes(v) ? values.filter((x) => x !== v) : [...values, v]
  return (
    <section
      aria-labelledby="recommendation-title"
      className="rounded-[22px] border border-[#45314e] bg-[#24172f] p-4 md:p-6 space-y-4"
    >
      <h2 id="recommendation-title" className="text-lg font-bold">
        Mes recommandations
      </h2>
      <label className="flex gap-3 items-center">
        <input
          type="checkbox"
          checked={draft.enabled}
          onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))}
        />{' '}
        Personnaliser mes recommandations
      </label>
      <fieldset disabled={!draft.enabled} className="space-y-3 disabled:opacity-50">
        <legend className="font-semibold">Catégories préférées</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_GROUPS.map((g) => (
            <button
              type="button"
              key={g.value}
              aria-pressed={draft.categories.includes(g.value)}
              onClick={() => setDraft((d) => ({ ...d, categories: toggle(d.categories, g.value) }))}
              className={`rounded-xl border px-3 py-2 text-sm ${draft.categories.includes(g.value) ? 'border-[#ff791f] bg-[#51334a]' : 'border-[#49354f]'}`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset disabled={!draft.enabled} className="space-y-3 disabled:opacity-50">
        <legend className="font-semibold">Villes préférées</legend>
        <div className="flex flex-wrap gap-2">
          {CITIES.map((c) => {
            const city = normalizeCity(c)
            return (
              city && (
                <button
                  key={city}
                  type="button"
                  aria-pressed={draft.cities.includes(city)}
                  onClick={() => setDraft((d) => ({ ...d, cities: toggle(d.cities, city) }))}
                  className={`rounded-xl border px-3 py-2 text-sm ${draft.cities.includes(city) ? 'border-[#ff791f] bg-[#51334a]' : 'border-[#49354f]'}`}
                >
                  {city}
                </button>
              )
            )
          })}
        </div>
      </fieldset>
      <label className="flex gap-3 items-center">
        <input
          type="checkbox"
          disabled={!draft.enabled}
          checked={draft.useFavorites}
          onChange={(e) => setDraft((d) => ({ ...d, useFavorites: e.target.checked }))}
        />{' '}
        Utiliser mes favoris
      </label>
      {!anonymous && (
        <label className="flex gap-3 items-center">
          <input
            type="checkbox"
            disabled={!draft.enabled}
            checked={draft.usePurchases}
            onChange={(e) => setDraft((d) => ({ ...d, usePurchases: e.target.checked }))}
          />{' '}
          Utiliser mon historique d’achat
        </label>
      )}
      <p className="text-xs text-white/70">
        {anonymous ? 'Préférences locales sur cet appareil.' : 'Préférences liées à votre compte.'}{' '}
        Aucune position GPS enregistrée. Les catégories, villes et favoris autorisés sont utilisés pour
        le classement.
      </p>
      <button
        type="button"
        className="rounded-xl bg-[#ff791f] text-[#14091f] font-bold px-4 py-3"
        onClick={async () =>
          setMessage((await save(draft)) ? 'Préférences enregistrées.' : 'Impossible d’enregistrer.')
        }
      >
        Enregistrer mes préférences
      </button>
      <button
        type="button"
        className="block underline text-sm"
        onClick={async () => {
          if (await reset()) {
            setDraft({
              enabled: true,
              categories: [],
              cities: [],
              useFavorites: false,
              usePurchases: false,
            })
            setMessage('Préférences réinitialisées.')
          } else setMessage('Impossible de réinitialiser.')
        }}
      >
        Réinitialiser mes préférences
      </button>
      <p role="status" className="text-sm">
        {message}
      </p>
    </section>
  )
}
