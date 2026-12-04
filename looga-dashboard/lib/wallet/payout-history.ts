import type { WalletDataState, PayoutStatus, PayoutMethod, WalletPayoutView } from './types'
import { PAYOUT_STATUSES, PAYOUT_METHODS } from './types'
import { groupPayoutsByStatus } from './selectors'
import { isWalletTimestamp, isXofAmount } from './validation'

export type PayoutGroup = 'progress'|'paid'|'rejected'
export type HistoryRow = Pick<WalletPayoutView,'id'|'grossAmount'|'estimatedCommission'|'estimatedNet'|'method'|'status'|'maskedDestination'|'createdAt'|'reviewedAt'|'paidAt'>
export type PayoutTotals = {count:number;grossAmount:number|null}
export type PayoutHistory =
  | {state:'ready'|'refreshing'|'empty';groups:Record<PayoutGroup,HistoryRow[]>;totals:Record<PayoutGroup,PayoutTotals>}
  | {state:'loading'|'unavailable'|'restricted'|'invalid'}
export const payoutMethods: Record<PayoutMethod,string> = {
  wave:'Wave',orange_money:'Orange Money',mtn_momo:'MTN Mobile Money',bank_transfer:'Virement bancaire'
}
export const payoutStatuses: Record<PayoutStatus,string> = {
  pending:'En attente',approved:'Approuvé',paid:'Effectué',rejected:'Refusé'
}
function masked(value:unknown, method:PayoutMethod):string|null {
  if(typeof value!=='string')return null
  const pattern=method==='bank_transfer'?/^•••• [a-z0-9]{4}$/i:/^•••• [0-9]{4}$/
  return pattern.test(value)&&value.length===9?value:null
}
function checkedDate(value:unknown,min:number,max:number):value is string|null {
  return value===null||(isWalletTimestamp(value)&&Date.parse(value)>=min&&Date.parse(value)<=max)
}
function safeEstimate(row:WalletPayoutView) {
  const fee=row.estimatedCommission,net=row.estimatedNet
  const exact=Math.floor(row.grossAmount/25)*2+Math.round((row.grossAmount%25)*2/25)
  return isXofAmount(fee)&&isXofAmount(net)&&fee===exact&&net===row.grossAmount-fee
}
export function presentPayoutHistory(state:WalletDataState):PayoutHistory {
  if(state.state!=='ready'&&state.state!=='refreshing')return {state:state.state}
  const data=state.state==='ready'?state.data:state.previous
  if(data.capabilities?.payoutHistory==='restricted')return {state:'restricted'}
  if(data.capabilities?.payoutHistory!=='available')return {state:'unavailable'}
  if(!isWalletTimestamp(data.fetchedAt)||!Array.isArray(data.payouts))return {state:'invalid'}
  const end=Date.parse(data.fetchedAt),seen=new Set<string>(),rows:HistoryRow[]=[]
  for(const p of data.payouts){
    if(!p||typeof p!=='object'||typeof p.id!=='string'||!p.id.length||p.id.trim()!==p.id||p.id.length>256||seen.has(p.id)||
       !isXofAmount(p.grossAmount)||p.grossAmount===0||!PAYOUT_METHODS.includes(p.method)||!PAYOUT_STATUSES.includes(p.status)||
       !isWalletTimestamp(p.createdAt)||Date.parse(p.createdAt)>end)return {state:'invalid'}
    const start=Date.parse(p.createdAt)
    if(!checkedDate(p.reviewedAt,start,end)||!checkedDate(p.paidAt,p.reviewedAt===null?start:Date.parse(p.reviewedAt),end)||
       (p.status!=='paid'&&p.paidAt!==null)||(p.status==='pending'&&p.reviewedAt!==null))return {state:'invalid'}
    seen.add(p.id)
    const estimate=safeEstimate(p)
    // The existing admin note has no public/private discriminator. Never project it.
    rows.push({id:p.id,grossAmount:p.grossAmount,estimatedCommission:estimate?p.estimatedCommission:null,estimatedNet:estimate?p.estimatedNet:null,
      method:p.method,status:p.status,maskedDestination:masked(p.maskedDestination,p.method),createdAt:p.createdAt,reviewedAt:p.reviewedAt,paidAt:p.paidAt})
  }
  rows.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt)||(a.id<b.id?-1:a.id>b.id?1:0))
  const groups:Record<PayoutGroup,HistoryRow[]>={progress:[],paid:[],rejected:[]}
  for(const row of rows)groups[row.status==='pending'||row.status==='approved'?'progress':row.status].push(row)
  // Reuse the audited aggregate selector. It only uses status and gross amount.
  const aggregate=groupPayoutsByStatus(rows.map(row=>({...row,note:null})))
  const sum=aggregate.pending.grossAmount===null||aggregate.approved.grossAmount===null?null:aggregate.pending.grossAmount+aggregate.approved.grossAmount
  const totals={progress:{count:groups.progress.length,grossAmount:isXofAmount(sum)?sum:null},paid:aggregate.paid,rejected:aggregate.rejected}
  return {state:rows.length?state.state:'empty',groups,totals}
}
export type PayoutStage={label:string;date:string|null;state:'done'|'waiting'|'rejected'}
export function payoutTimeline(row:HistoryRow):PayoutStage[]{
  const stages:PayoutStage[]=[{label:'Demande enregistrée',date:row.createdAt,state:'done'}]
  if(row.status==='rejected')return [...stages,{label:'Demande refusée',date:row.reviewedAt,state:'rejected'}]
  return [...stages,{label:'Demande approuvée',date:row.reviewedAt,state:row.status==='pending'?'waiting':'done'},
    {label:'Reversement déclaré payé',date:row.paidAt,state:row.status==='paid'?'done':'waiting'}]
}
