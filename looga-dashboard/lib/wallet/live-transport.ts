import { createPreviewWalletProvider, type WalletPreviewTransport } from './provider'

// Same-origin authenticated read; no writes, no client-supplied organizer ID.
export const livePayoutTransport: WalletPreviewTransport = async (_identity, signal) => {
  const response = await fetch('/api/payouts', {
    method: 'GET', credentials: 'same-origin', cache: 'no-store', signal,
    headers: { Accept: 'application/json' },
  })
  if (response.status === 401 || response.status === 403) return { kind: 'restricted' }
  if (!response.ok) return { kind: 'unavailable' }
  return { kind: 'ok', payload: await response.json() }
}

export const liveWalletProvider = createPreviewWalletProvider(livePayoutTransport)
