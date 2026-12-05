import type { WalletDataState, WalletTab } from './types'
import { validatePayoutRequest, validatePayoutsResponse, isXofAmount } from './validation'
import { maskDestination } from './adapter'

export const LIVE_WALLET_TABS = [
  {id:'overview',label:'Synthèse'},
  {id:'transactions',label:'Transactions'},
  {id:'payouts',label:'Reversements'},
  {id:'documents',label:'Documents'},
] as const satisfies readonly {id:WalletTab;label:string}[]
export type LiveWalletTab = typeof LIVE_WALLET_TABS[number]['id']
export function resolveLiveWalletTab(value:unknown):LiveWalletTab {
  return LIVE_WALLET_TABS.find(tab=>tab.id===value)?.id ?? 'overview'
}
export function liveWalletHref(value:unknown):string {
  const tab=resolveLiveWalletTab(value)
  return tab==='overview'?'/payouts':'/payouts?tab='+tab
}

/** Only the legacy request flow, not a grant of new financial capabilities. */
export function currentWithdrawalAmount(state:WalletDataState,authorized:boolean,hidden:boolean):number|null {
  if(!authorized||hidden||state.state!=='ready'||state.data.capabilities.balance!=='available'||state.data.balance.state!=='available')return null
  const b=state.data.balance.value
  if(!b.reconciled||b.currency!=='XOF'||b.basis!=='gross'||!isXofAmount(b.grossAvailable)||b.grossAvailable<=0||
    !isXofAmount(b.estimatedWithdrawalFee)||!isXofAmount(b.estimatedWithdrawalNet)||
    b.estimatedWithdrawalNet!==b.grossAvailable-b.estimatedWithdrawalFee)return null
  return b.grossAvailable
}

/** Same legacy gross calculation, but fail closed on malformed/overflowing rows.
 * This does NOT prove payment reconciliation or 48h eligibility.
 */
export function buildLiveReadPayload(tickets:unknown,requests:unknown) {
  if(!Array.isArray(tickets)||!Array.isArray(requests))return null
  let revenue=0,paid=0,locked=0
  for(const row of tickets){
    if(!row||!isXofAmount(row.total_price))return null
    revenue+=row.total_price
    if(!isXofAmount(revenue))return null
  }
  const safe=[]
  for(const row of requests){
    if(!row||typeof row!=='object')return null
    const checked=validatePayoutRequest({...row,admin_note:null})
    if(!checked.ok)return null
    const r=checked.value
    if(r.status==='paid')paid+=r.amount
    if(r.status==='pending'||r.status==='approved')locked+=r.amount
    if(!isXofAmount(paid)||!isXofAmount(locked))return null
    safe.push({id:r.id,amount:r.amount,method:r.method,status:r.status,
      created_at:r.created_at,reviewed_at:r.reviewed_at,paid_at:r.paid_at,
      phone_number:null,bank_details:null,admin_note:null,masked_destination:maskDestination(r)})
  }
  const payload={balance:{revenue_total:revenue,paid_out:paid,locked,
    available:paid<=revenue&&locked<=revenue-paid?revenue-paid-locked:0},requests:safe}
  return validatePayoutsResponse(payload).ok?payload:null
}
export function isMaskedLiveDestination(value:unknown):value is string {
  return typeof value==='string'&&/^•••• [a-z0-9]{4}$/i.test(value)
}

/** Live display only; missing data remains distinct from masked amounts. */
export function livePrivacyValue(value:string):string { return value==='—'?'—':'******' }
/** Convenience amounts, not commercial thresholds. */
export function liveWithdrawalShortcuts(available:number):number[] {
  if(!Number.isSafeInteger(available)||available<=0)return []
  const defaults=available>50000?[50000,100000,250000]:[500,1000]
  const amounts=defaults.filter(n=>n<available)
  if(!amounts.length&&available>1)amounts.push(Math.floor(available/2))
  return [...amounts,available]
}
