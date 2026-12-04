import type { WalletBalanceView, WalletDataState } from './types'
import { isXofAmount } from './validation'
import { formatXof } from './formatters'

export type BalanceCardPresentation = {
  state: WalletDataState['state'] | 'inconsistent'
  gross: string
  fee: string
  net: string
  message: string
}

const dash = '—'
const hidden = (state: BalanceCardPresentation['state'], message: string): BalanceCardPresentation =>
  ({ state, gross: dash, fee: dash, net: dash, message })

/** Presentation only; estimates originate in the existing validated adapter. */
export function presentBalanceCard(state: WalletDataState): BalanceCardPresentation {
  if (state.state === 'restricted') return hidden('restricted', 'Accès aux informations financières restreint.')
  if (state.state === 'loading') return hidden('loading', 'Chargement des informations financières…')
  // A failed refresh does not authorize stale financial amounts to remain visible.
  if (state.state === 'unavailable') return hidden('unavailable', 'Les informations financières sont temporairement indisponibles.')
  const snapshot = state.state === 'refreshing' ? state.previous : state.data
  if (snapshot.capabilities.balance === 'restricted') return hidden('restricted', 'Accès aux informations financières restreint.')
  if (snapshot.capabilities.balance !== 'available' || snapshot.balance.state !== 'available') {
    return hidden('unavailable', 'Les informations financières sont temporairement indisponibles.')
  }
  const balance: WalletBalanceView = snapshot.balance.value
  if (balance.currency !== 'XOF' || balance.basis !== 'gross' || !isXofAmount(balance.grossAvailable)) {
    return hidden('unavailable', 'Les informations financières sont temporairement indisponibles.')
  }
  const gross = formatXof(balance.grossAvailable)
  if (!balance.reconciled) return {
    ...hidden('inconsistent', 'Les données financières présentent une incohérence.'),
    gross,
  }
  const fee = balance.estimatedWithdrawalFee
  const net = balance.estimatedWithdrawalNet
  if (!isXofAmount(fee) || !isXofAmount(net) || fee > balance.grossAvailable || net !== balance.grossAvailable - fee) {
    return {
      ...hidden(state.state, state.state === 'refreshing'
        ? 'Actualisation des informations financières… Estimation indisponible.'
        : 'Estimation du montant net indisponible.'),
      gross,
    }
  }
  return {
    state: state.state, gross, fee: formatXof(fee), net: formatXof(net),
    message: state.state === 'refreshing'
      ? 'Actualisation des informations financières… Dernières données disponibles.'
      : 'Estimation pour un retrait de la totalité du solde disponible.',
  }
}
