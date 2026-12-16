import { categoryValue } from './category-catalog'
import { normalizeCity } from './city-catalog'
import { normalizeRecommendationProfile, type RecommendationProfile } from './recommendation-profile'

export const RECOMMENDATION_WEIGHTS = {
  categories: 30,
  favorites: 25,
  purchases: 15,
  cities: 10,
  popularity: 10,
  date: 5,
  newness: 5,
} as const
export interface RecommendationEvent {
  id: string
  category: unknown
  city?: unknown
  status?: string
  isSoldOut?: boolean
  startAt?: string | null
  endAt?: string | null
  publishedAt?: string | null
  popularity?: number | null // normalized, verified input in [0,1], never inferred from sponsorship
}
const DAY = 86400000
const instant = (v: unknown): number | null => {
  if (typeof v !== 'string' || !v.trim()) return null
  const n = Date.parse(v)
  return Number.isFinite(n) ? n : null
}
const clamp = (n: number) => Math.max(0, Math.min(1, n))
export function rankRecommendations<T extends RecommendationEvent>(
  events: readonly T[],
  profile: RecommendationProfile,
  asOf: string,
): Array<{ event: T; score: number }> {
  const now = instant(asOf)
  if (now === null) throw new Error('Invalid recommendation reference time')
  const p = normalizeRecommendationProfile(profile)
  const seen = new Set<string>()
  const results: Array<{ event: T; score: number; start: number }> = []
  for (const event of events) {
    const start = instant(event.startAt),
      end = instant(event.endAt),
      published = instant(event.publishedAt)
    if (
      !event.id ||
      seen.has(event.id) ||
      event.status !== 'published' ||
      event.isSoldOut === true ||
      p.owned.has(event.id) ||
      p.hidden.has(event.id) ||
      start === null ||
      (event.endAt != null && (end === null || end <= start)) ||
      (end !== null ? end <= now : start < now)
    )
      continue
    seen.add(event.id)
    let sum = 0,
      weight = 0
    const add = (w: number, v: number | null) => {
      if (v !== null) {
        sum += w * clamp(v)
        weight += w
      }
    }
    const category = categoryValue(event.category),
      city = normalizeCity(event.city)
    if (p.enabled) {
      add(
        RECOMMENDATION_WEIGHTS.categories,
        p.categories.size && category ? (p.categories.get(category) ?? 0) : null,
      )
      add(
        RECOMMENDATION_WEIGHTS.favorites,
        p.favorites.size && category ? (p.favorites.get(category) ?? 0) : null,
      )
      add(
        RECOMMENDATION_WEIGHTS.purchases,
        p.purchases.size && category ? (p.purchases.get(category) ?? 0) : null,
      )
      add(RECOMMENDATION_WEIGHTS.cities, p.cities.size && city ? (p.cities.get(city) ?? 0) : null)
    }
    add(
      RECOMMENDATION_WEIGHTS.popularity,
      typeof event.popularity === 'number' &&
        Number.isFinite(event.popularity) &&
        event.popularity >= 0 &&
        event.popularity <= 1
        ? event.popularity
        : null,
    )
    add(RECOMMENDATION_WEIGHTS.date, 1 - clamp((start - now) / (30 * DAY)))
    add(
      RECOMMENDATION_WEIGHTS.newness,
      published !== null && published <= now ? 1 - clamp((now - published) / (14 * DAY)) : null,
    )
    results.push({ event, score: weight ? (100 * sum) / weight : 0, start })
  }
  return results
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.start - b.start ||
        (a.event.id < b.event.id ? -1 : a.event.id > b.event.id ? 1 : 0),
    )
    .map(({ event, score }) => ({ event, score }))
}
