'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { unavailableWalletProvider } from '../../lib/wallet/provider'
import type { WalletProvider } from '../../lib/wallet/provider'
import type { WalletDataState, WalletSnapshot } from '../../lib/wallet/types'

interface Entry { identity: string; provider: WalletProvider; state: WalletDataState }
function previousSnapshot(state: WalletDataState): WalletSnapshot | undefined {
  if (state.state === 'ready') return state.data
  if (state.state === 'refreshing' || state.state === 'unavailable') return state.previous
  return undefined
}
const restrictedState = (): WalletDataState => ({ state: 'restricted', message: 'Accès financier indisponible.' })

/** Identity is an opaque user/organizer scope, supplied by the caller; this hook is not authorization. */
export function useWallet(identity: string | null, authorized: boolean, provider: WalletProvider = unavailableWalletProvider) {
  const [entry, setEntry] = useState<Entry | null>(null)
  const [revision, setRevision] = useState(0)
  const active = useRef<AbortController | null>(null)
  const allowed = authorized && typeof identity === 'string' && identity.trim().length > 0

  useEffect(() => {
    if (!allowed || identity === null) {
      setEntry(null)
      return
    }
    const controller = new AbortController()
    active.current = controller
    const publish = (state: WalletDataState) => {
      if (!controller.signal.aborted) setEntry({ identity, provider, state })
    }
    setEntry(current => {
      const previous = current?.identity === identity && current.provider === provider
        ? previousSnapshot(current.state) : undefined
      return { identity, provider, state: previous ? { state: 'refreshing', previous } : { state: 'loading' } }
    })
    void (async () => {
      try {
        const result = await provider.load(identity, controller.signal)
        if (controller.signal.aborted) return
        if (result.kind === 'ready') publish({ state: 'ready', data: result.data })
        else if (result.kind === 'restricted') publish(restrictedState())
        else setEntry(current => {
          if (controller.signal.aborted || current?.identity !== identity || current.provider !== provider) return current
          const previous = previousSnapshot(current.state)
          return { identity, provider, state: previous
            ? { state: 'unavailable', message: 'Informations financières indisponibles.', previous }
            : { state: 'unavailable', message: 'Informations financières indisponibles.' } }
        })
      } catch {
        if (!controller.signal.aborted) setEntry(current => {
          if (controller.signal.aborted || current?.identity !== identity || current.provider !== provider) return current
          const previous = previousSnapshot(current.state)
          return { identity, provider, state: previous
            ? { state: 'unavailable', message: 'Informations financières indisponibles.', previous }
            : { state: 'unavailable', message: 'Informations financières indisponibles.' } }
        })
      }
    })()
    return () => {
      controller.abort()
      if (active.current === controller) active.current = null
    }
  }, [identity, allowed, provider, revision])

  const refresh = useCallback(() => {
    if (!allowed) return
    active.current?.abort()
    setRevision(value => value + 1)
  }, [allowed])

  // Scope-check synchronously at render time, before an effect can clear old state.
  const state: WalletDataState = !allowed ? restrictedState()
    : entry?.identity === identity && entry.provider === provider ? entry.state : { state: 'loading' }
  return { state, refresh }
}
