import { adaptBalance, adaptPayout } from './adapter'
import { isWalletTimestamp, validatePayoutsResponse } from './validation'
import type { WalletCapabilities, WalletPayoutView, WalletSnapshot } from './types'

export type WalletTransportResult =
  | { kind: 'ok'; payload: unknown }
  | { kind: 'restricted' }
  | { kind: 'unavailable' }

export type WalletPreviewTransport = (identity: string, signal: AbortSignal) => Promise<WalletTransportResult>
export type WalletProviderResult =
  | { kind: 'ready'; data: WalletSnapshot }
  | { kind: 'restricted'; message: string }
  | { kind: 'unavailable'; message: string }
export interface WalletProvider {
  load(identity: string, signal: AbortSignal): Promise<WalletProviderResult>
}
const restricted = (): WalletProviderResult => ({ kind: 'restricted', message: 'Accès financier indisponible.' })
const unavailable = (): WalletProviderResult => ({ kind: 'unavailable', message: 'Informations financières indisponibles.' })
const capabilities = (): WalletCapabilities => ({
  balance: 'available', payoutHistory: 'available', transactionHistory: 'unavailable', withdrawal: 'restricted',
  salesHistory: 'unavailable', financialCharts: 'unavailable', savedAccounts: 'unavailable',
  financialExports: 'unavailable', officialReceipts: 'unavailable',
})

/** Preview-only dependency injection. No built-in transport, persistence or actual financial operations. */
export function createPreviewWalletProvider(transport: WalletPreviewTransport, clock = () => new Date().toISOString()): WalletProvider {
  return {
    async load(identity, signal) {
      if (!identity.trim()) return restricted()
      signal.throwIfAborted()
      try {
        const response = await transport(identity, signal)
        signal.throwIfAborted()
        if (response.kind === 'restricted') return restricted()
        if (response.kind !== 'ok') return unavailable()
        const parsed = validatePayoutsResponse(response.payload)
        if (!parsed.ok) return unavailable()
        const balance = adaptBalance(parsed.value.balance)
        if (balance.state !== 'available') return unavailable()
        const payouts: WalletPayoutView[] = []
        for (const row of parsed.value.requests) {
          const payout = adaptPayout(row)
          if (payout === null) return unavailable()
          payouts.push(payout)
        }
        const fetchedAt = clock()
        if (!isWalletTimestamp(fetchedAt)) return unavailable()
        return { kind: 'ready', data: {
          source: 'preview', balance, payouts, transactions: [],
          capabilities: capabilities(), fetchedAt,
        } }
      } catch {
        signal.throwIfAborted()
        // Do not expose transport errors or raw payload details.
        return unavailable()
      }
    },
  }
}

/** Safe default: no injected test transport and no simulated amounts. */
export const unavailableWalletProvider: WalletProvider = {
  async load(identity, signal) {
    signal.throwIfAborted()
    return identity.trim() ? unavailable() : restricted()
  },
}
