import type { WalletTab } from './types'

export const WALLET_TABS = [
  { id: 'overview', label: 'Vue d’ensemble' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'payouts', label: 'Reversements' },
  { id: 'accounts', label: 'Comptes' },
  { id: 'documents', label: 'Documents' },
] as const satisfies readonly { id: WalletTab; label: string }[]

/** Only a single, exact, recognized value is accepted. No external destination. */
export function resolveWalletTab(value: unknown): WalletTab {
  return WALLET_TABS.find(tab => tab.id === value)?.id ?? 'overview'
}

export function walletTabHref(tab: WalletTab): string {
  const safe = resolveWalletTab(tab)
  return safe === 'overview' ? '/wallet-preview' : '/wallet-preview?tab=' + safe
}
