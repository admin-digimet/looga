'use client'
import { useState, useEffect, useRef } from 'react'
import { createClient } from '../../lib/supabase/client'
import type { Snapshot } from '../../lib/wallet/ledger'
const prefix = 'fin01:'
export function useStatement(identity: string, org: string) {
  const [data, set] = useState<Snapshot | null>(null)
  const [hidden, mask] = useState(true)
  const [busy, loading] = useState(true)
  const [error, fail] = useState(false)
  const refresh = useRef(() => {})
  useEffect(() => {
    let active = true,
      blocked = false,
      last = 0,
      scope = ''
    let current: AbortController | undefined
    function clear() {
      blocked = true
      current?.abort()
      set(null)
      mask(true)
      fail(true)
      loading(false)
      try {
        if (scope) sessionStorage.removeItem(prefix + scope)
      } catch {}
    }
    async function load() {
      if (current || blocked || !active) return
      const controller = new AbortController()
      current = controller
      loading(true)
      const timeout = setTimeout(() => {
        controller.abort()
        if (active) fail(true)
      }, 20000)
      try {
        const r = await fetch('/api/wallet', {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        })
        if (!active || blocked || controller.signal.aborted) return
        if (
          r.redirected ||
          [401, 403].includes(r.status) ||
          (r.ok && !r.headers.get('content-type')?.includes('application/json'))
        )
          return clear()
        if (!r.ok) throw Error()
        const next: Snapshot = await r.json()
        if (!active || blocked || controller.signal.aborted) return
        if (
          next.uid !== identity ||
          next.org !== org ||
          !next.scope ||
          (scope && scope !== next.scope) ||
          !next.summary ||
          !Array.isArray(next.entries) ||
          !Array.isArray(next.payouts) ||
          !Number.isFinite(Date.parse(next.asOf))
        )
          return clear()
        if (!scope) {
          scope = next.scope
          try {
            mask(sessionStorage.getItem(prefix + scope) !== 'visible')
          } catch {
            mask(true)
          }
        }
        set(next)
        fail(false)
        last = Date.now()
      } catch {
        if (active) fail(true)
      } finally {
        clearTimeout(timeout)
        if (current === controller) {
          current = undefined
          if (active) loading(false)
        }
      }
    }
    refresh.current = () => (blocked ? window.location.reload() : void load())
    const resume = () => {
      if (!document.hidden && Date.now() - last > 3000) void load()
    }
    const online = () => void load()
    const leave = () => {
      set(null)
      mask(true)
      scope = ''
      last = 0
      current?.abort()
      current = undefined
    }
    const client = createClient()
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (
        (event === 'INITIAL_SESSION' && !session) ||
        event === 'SIGNED_OUT' ||
        (session && session.user.id !== identity)
      )
        clear()
    })
    const timer = setInterval(() => {
      if (!document.hidden && navigator.onLine && Date.now() - last >= 300000) void load()
    }, 300000)
    window.addEventListener('online', online)
    window.addEventListener('focus', resume)
    window.addEventListener('pagehide', leave)
    window.addEventListener('pageshow', resume)
    document.addEventListener('visibilitychange', resume)
    void load()
    return () => {
      active = false
      current?.abort()
      subscription.unsubscribe()
      clearInterval(timer)
      window.removeEventListener('online', online)
      window.removeEventListener('focus', resume)
      window.removeEventListener('pageshow', resume)
      window.removeEventListener('pagehide', leave)
      document.removeEventListener('visibilitychange', resume)
    }
  }, [identity, org])
  function toggle() {
    if (!data) return
    try {
      if (hidden) sessionStorage.setItem(prefix + data.scope, 'visible')
      else sessionStorage.removeItem(prefix + data.scope)
    } catch {}
    mask(!hidden)
  }
  return {
    data: data?.uid === identity && data.org === org ? data : null,
    busy,
    error,
    hidden,
    toggle,
    reload: () => refresh.current(),
  }
}
