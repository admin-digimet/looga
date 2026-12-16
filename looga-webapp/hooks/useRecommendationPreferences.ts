'use client'
import { useEffect, useState } from 'react'
import { useAuthStore } from '@/lib/store/authStore'
import {
  defaultPreferences,
  decodePreferences,
  normalizePreferences,
  preferenceKey,
  type VisitorPreferences,
} from '../../packages/event-ui/visitor-preferences'

import { accountHeaders } from '@/lib/api/favorites'
import { SUPABASE_URL } from '@/lib/constants'
const endpoint = SUPABASE_URL + '/rest/v1/catalog_preferences'
export const guest = 'looga_recommendation_v1:guest'
export function useRecommendationPreferences() {
  const id = useAuthStore((s) => (s.isLoading ? null : s.isAuthenticated ? s.user?.id || null : ''))
  const key = id === null ? null : id ? preferenceKey(id) : guest
  const [record, setRecord] = useState<{ key: string; value: VisitorPreferences } | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!key) return
    let request: AbortController
    async function reload() {
      request?.abort()
      request = new AbortController()
      const { signal } = request
      if (!key) return
      try {
        let value = decodePreferences(localStorage.getItem(key))
        if (id) {
          const headers = await accountHeaders(id, signal)
          const res = await fetch(endpoint + '?user_id=eq.' + encodeURIComponent(id), {
            headers,
            signal,
            cache: 'no-store',
          })
          if (!res.ok) throw Error()
          const [row] = await res.json()
          if (row)
            value = normalizePreferences({
              ...row,
              useFavorites: row.use_favorites,
              usePurchases: row.use_purchases,
            })
        }
        if (!signal.aborted) {
          setRecord({ key, value })
          setError(false)
        }
      } catch {
        if (!signal.aborted) {
          setError(true)
          setRecord({ key, value: { ...defaultPreferences(), enabled: false } })
        }
      }
    }
    void reload()
    const changed = (e: StorageEvent) => {
      if (!e.key || e.key === key) void reload()
    }
    window.addEventListener('storage', changed)
    window.addEventListener('catalog-change', reload)
    window.addEventListener('online', reload)
    return () => {
      request.abort()
      window.removeEventListener('storage', changed)
      window.removeEventListener('catalog-change', reload)
      window.removeEventListener('online', reload)
    }
  }, [key, id])
  const ready = !!key && record?.key === key
  async function save(v: VisitorPreferences) {
    if (!ready || !key) return false
    const value = normalizePreferences(v)
    try {
      if (id) {
        const headers = await accountHeaders(id, new AbortController().signal)
        const response = await fetch(endpoint + '?on_conflict=user_id', {
          method: 'POST',
          headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=representation' },
          body: JSON.stringify({
            user_id: id,
            categories: value.categories,
            cities: value.cities,
            enabled: value.enabled,
            use_favorites: value.useFavorites,
            use_purchases: value.usePurchases,
          }),
        })
        if (!response.ok || (await response.json())[0]?.user_id !== id) return false
      } else value.usePurchases = false
      const a = useAuthStore.getState()
      if (a.isLoading || (a.isAuthenticated ? a.user?.id : '') !== id) return false
      localStorage.setItem(key, JSON.stringify(value))
      window.dispatchEvent(new Event('catalog-change'))
      return true
    } catch {
      return false
    }
  }
  return {
    preferences: ready ? record.value : defaultPreferences(),
    ready,
    error,
    save,
    reset: () => save(defaultPreferences()),
    accountKey: ready ? key : null,
  }
}
