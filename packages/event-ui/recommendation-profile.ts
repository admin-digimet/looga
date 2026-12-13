import { categoryValue, type CatalogCategory } from './category-catalog'
import { normalizeCity, type CatalogCity } from './city-catalog'

export interface RecommendationProfile {
  enabled: boolean
  categories?: readonly unknown[]
  cities?: readonly unknown[]
  favoriteCategories?: readonly unknown[]
  purchaseCategories?: readonly unknown[]
  ownedEventIds?: readonly string[]
  hiddenEventIds?: readonly string[]
}
function frequencies<T extends string>(values: readonly unknown[] | undefined, normalize: (v:unknown)=>T|''): Map<T,number> {
  const counts = new Map<T,number>()
  for (const value of values ?? []) {
    const key = normalize(value)
    if (key) counts.set(key,(counts.get(key) ?? 0)+1)
  }
  const max = Math.max(0,...counts.values())
  if (max) for (const [key,count] of counts) counts.set(key,count/max)
  return counts
}
export function normalizeRecommendationProfile(profile: RecommendationProfile) {
  return {
    enabled: profile.enabled,
    categories: frequencies<CatalogCategory>(profile.categories,categoryValue),
    favorites: frequencies<CatalogCategory>(profile.favoriteCategories,categoryValue),
    purchases: frequencies<CatalogCategory>(profile.purchaseCategories,categoryValue),
    cities: frequencies<CatalogCity>(profile.cities,normalizeCity),
    owned: new Set(profile.ownedEventIds ?? []),
    hidden: new Set(profile.hiddenEventIds ?? []),
  }
}
