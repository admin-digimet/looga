import type { DestinationDraft } from './withdrawal'
import { estimateWithdrawal,validateDestination } from './withdrawal'
import type { PayoutMethod } from './types'

export type WithdrawalReviewData=Readonly<{gross:number;fee:number;net:number;remaining:number;balance:number;method:PayoutMethod;masked:string}>
export function prepareReview(amount:string,balance:number,draft:DestinationDraft):WithdrawalReviewData|null {
  const estimate=estimateWithdrawal(amount,balance),destination=validateDestination(draft)
  if(!estimate.ok||!destination.ok)return null
  return Object.freeze({gross:estimate.gross,fee:estimate.fee,net:estimate.net,remaining:estimate.remaining,balance,method:destination.method,masked:destination.masked})
}
export type SimulationResult='success'|'error'
// No payload or transport. Only the disposable CI fixture defers the outcome.
export type ConfirmationSimulation=()=>Promise<SimulationResult>
export const simulateConfirmation:ConfirmationSimulation=async()=> 'success'
export function createConfirmationLock(){
  let active:symbol|null=null,settled=false
  return {
    begin(consent:boolean,review:WithdrawalReviewData|null){
      if(!consent||!review||active!==null)return null
      active=Symbol();settled=false
      return active
    },
    finish(token:symbol){if(active!==token||settled)return false;settled=true;return true},
    cancel(){active=null;settled=false},
  }
}
