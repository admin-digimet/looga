import type { WalletDataState, WalletSnapshot, PayoutStatus } from './types'
import { PAYOUT_STATUSES } from './types'
import { getBalanceDistribution, getRecentActivity, groupPayoutsByMonth } from './selectors'
import type { BalanceDistribution } from './selectors'
import { isWalletTimestamp, isXofAmount } from './validation'

export type Period = 3 | 6
export type BlockState = 'ready' | 'empty' | 'unavailable' | 'restricted' | 'inconsistent'
type Block<T> = { state: 'ready'; value: T } | { state: Exclude<BlockState,'ready'> }
export type RecentItem = { id: string; date: string; amount: number; status: PayoutStatus }
export type MonthItem = { month: string; amount: number }
export type ChartData = { months: MonthItem[]; total: number }
export type Overview = {
  state: WalletDataState['state']
  balance: Block<BalanceDistribution>
  recent: Block<RecentItem[]>
  chart: Block<ChartData>
}
const blocked = <T>(state: Exclude<BlockState,'ready'>): Block<T> => ({state})
function historyValid(data: WalletSnapshot) {
  return isWalletTimestamp(data.fetchedAt) && data.payouts.every(p =>
    isWalletTimestamp(p.createdAt) && Date.parse(p.createdAt) <= Date.parse(data.fetchedAt) &&
    isXofAmount(p.grossAmount) && p.grossAmount > 0 && PAYOUT_STATUSES.includes(p.status)) &&
    new Set(data.payouts.map(p=>p.id)).size === data.payouts.length
}
function chartFor(data: WalletSnapshot, period: Period): Block<ChartData> {
  if (data.capabilities.payoutHistory === 'restricted' || data.capabilities.financialCharts === 'restricted') return blocked('restricted')
  if (data.capabilities.payoutHistory !== 'available' || data.capabilities.financialCharts !== 'available' || !historyValid(data)) return blocked('unavailable')
  if (period !== 3 && period !== 6) return blocked('unavailable')
  const groups = groupPayoutsByMonth(data.payouts)
  if (groups === null) return blocked('unavailable')
  const end = new Date(data.fetchedAt)
  const endMonth = end.getUTCFullYear() * 12 + end.getUTCMonth()
  const months = new Map<string,number>()
  let total = 0
  for (const group of groups) {
    const [year,month] = group.month.split('-').map(Number)
    const index = year * 12 + month - 1
    if (index < endMonth - period + 1 || index > endMonth) continue
    if (group.grossAmount === null) return blocked('unavailable')
    const sum = (months.get(group.month) ?? 0) + group.grossAmount
    total += group.grossAmount
    if (!isXofAmount(sum) || !isXofAmount(total)) return blocked('unavailable')
    months.set(group.month,sum)
  }
  // Missing months are omitted; completeness is not asserted by the contract.
  if (!months.size) return blocked('empty')
  return {state:'ready',value:{months:Array.from(months,([month,amount])=>({month,amount})),total}}
}
export function presentOverview(state: WalletDataState, period: Period = 6): Overview {
  if (state.state !== 'ready' && state.state !== 'refreshing') {
    const reason = state.state === 'restricted' ? 'restricted' : 'unavailable'
    return {state:state.state,balance:blocked(reason),recent:blocked(reason),chart:blocked(reason)}
  }
  const data = state.state === 'ready' ? state.data : state.previous
  let balance: Overview['balance'] = blocked(data.capabilities.balance === 'restricted' ? 'restricted' : 'unavailable')
  if (data.capabilities.balance === 'available' && data.balance.state === 'available') {
    const v = data.balance.value
    const distribution = v.currency === 'XOF' && v.basis === 'gross' ? getBalanceDistribution(data.balance) : null
    balance = distribution ? {state:'ready',value:distribution} : blocked('inconsistent')
  }
  let recent: Overview['recent'] = blocked(data.capabilities.payoutHistory === 'restricted' ? 'restricted' : 'unavailable')
  if (data.capabilities.payoutHistory === 'available' && historyValid(data)) {
    const rows = getRecentActivity(data.payouts,5).map(p=>({id:p.id,date:p.createdAt,amount:p.grossAmount,status:p.status}))
    recent = rows.length ? {state:'ready',value:rows} : blocked('empty')
  }
  return {state:state.state,balance,recent,chart:chartFor(data,period)}
}
export function distributionShares(data: BalanceDistribution) {
  const amounts = [data.grossAvailable,data.grossWithdrawn,data.grossReserved]
  return data.grossRevenue === 0 ? null : amounts.map(a=>a / data.grossRevenue * 100)
}
