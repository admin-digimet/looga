import { categoryValue, type CatalogCategory } from './category-catalog'
import { favoriteScopeKey } from './favorites-sync'
/** Only explicit consent and a matching account or guest scope may provide affinity signals. */
export function favoriteAffinity(input: {
  accountId: string | null
  preferenceKey: string | null
  expectedPreferenceKey: string | null
  scopeKey: string | null
  ready: boolean
  consent: boolean
  ids: readonly string[]
  events: readonly { id: string; category: unknown; status?: string }[]
}): CatalogCategory[] {
  if (
    (!input.accountId && input.preferenceKey !== 'looga_recommendation_v1:guest') ||
    !input.ready ||
    !input.consent ||
    !input.preferenceKey ||
    input.preferenceKey !== input.expectedPreferenceKey
  )
    return []
  try {
    if (
      input.scopeKey !==
      favoriteScopeKey(input.accountId ? { kind: 'account', id: input.accountId } : { kind: 'guest' })
    )
      return []
  } catch {
    return []
  }
  const ids = new Set(input.ids),
    seen = new Set<string>(),
    out: CatalogCategory[] = []
  for (const event of input.events) {
    if (!ids.has(event.id) || seen.has(event.id) || event.status !== 'published') continue
    seen.add(event.id)
    const category = categoryValue(event.category)
    if (category) out.push(category)
  }
  return out
}
