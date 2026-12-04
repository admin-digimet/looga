import type { WalletDataState, PayoutMethod } from './types'
import { PAYOUT_METHODS } from './types'
import { isXofAmount } from './validation'
import { commissionFor } from '../payouts'

export type Eligibility={allowed:true;balance:number}|{allowed:false;reason:'loading'|'refreshing'|'restricted'|'unavailable'|'inconsistent'|'zero'}
export function withdrawalEligibility(state:WalletDataState):Eligibility {
  if(state.state!=='ready')return {allowed:false,reason:state.state}
  const {capabilities,balance}=state.data
  if(capabilities.balance==='restricted'||capabilities.withdrawal==='restricted')return {allowed:false,reason:'restricted'}
  if(capabilities.balance!=='available'||capabilities.withdrawal!=='available'||balance.state!=='available')return {allowed:false,reason:'unavailable'}
  const b=balance.value
  if(b.currency!=='XOF'||b.basis!=='gross'||!b.reconciled||
     ![b.grossRevenue,b.grossWithdrawn,b.grossReserved,b.grossAvailable].every(isXofAmount)||
     b.grossWithdrawn>b.grossRevenue||b.grossReserved>b.grossRevenue-b.grossWithdrawn||
     b.grossAvailable!==b.grossRevenue-b.grossWithdrawn-b.grossReserved)return {allowed:false,reason:'inconsistent'}
  if(b.grossAvailable===0)return {allowed:false,reason:'zero'}
  const full=estimateWithdrawal(String(b.grossAvailable),b.grossAvailable)
  if(!full.ok||b.estimatedWithdrawalFee!==full.fee||b.estimatedWithdrawalNet!==full.net)return {allowed:false,reason:'inconsistent'}
  return {allowed:true,balance:b.grossAvailable}
}
export type WithdrawalEstimate={ok:true;gross:number;fee:number;net:number;remaining:number}|{ok:false;reason:'empty'|'invalid'|'exceeds'|'inconsistent'}
export function estimateWithdrawal(raw:string,balance:number):WithdrawalEstimate {
  if(!isXofAmount(balance))return {ok:false,reason:'inconsistent'}
  if(raw==='')return {ok:false,reason:'empty'}
  if(typeof raw!=='string'||raw.length>16||!/^[0-9]+$/.test(raw))return {ok:false,reason:'invalid'}
  const gross=Number(raw)
  if(!isXofAmount(gross)||gross===0)return {ok:false,reason:'invalid'}
  if(gross>balance)return {ok:false,reason:'exceeds'}
  const fee=Math.floor(gross/25)*2+Math.round((gross%25)*2/25)
  if(commissionFor(gross)!==fee||!isXofAmount(fee)||fee>gross)return {ok:false,reason:'inconsistent'}
  return {ok:true,gross,fee,net:gross-fee,remaining:balance-gross}
}
export type DestinationDraft={method:PayoutMethod;phone:string;holder:string;bank:string;account:string}
export const emptyDestination=(method:PayoutMethod='wave'):DestinationDraft=>({method,phone:'',holder:'',bank:'',account:''})
export type DestinationResult={ok:true;method:PayoutMethod;masked:string}|{ok:false}
export function validateDestination(d:DestinationDraft):DestinationResult {
  if(!PAYOUT_METHODS.includes(d.method))return {ok:false}
  if(d.method==='bank_transfer'){
    if(typeof d.holder!=='string'||typeof d.bank!=='string'||typeof d.account!=='string'||
       !d.holder.trim()||!d.bank.trim()||d.holder.length>120||d.bank.length>120||
       /[\u0000-\u001f\u007f]/.test(d.holder+d.bank)||d.account.length>80||!/^[a-zA-Z0-9 -]+$/.test(d.account.trim()))return {ok:false}
    const compact=d.account.replace(/[ -]/g,'')
    return compact.length>4?{ok:true,method:d.method,masked:'•••• '+compact.slice(-4)}:{ok:false}
  }
  if(typeof d.phone!=='string'||d.phone.length>40||!/^\+?[0-9][0-9 .()-]*$/.test(d.phone.trim()))return {ok:false}
  const digits=d.phone.replace(/\D/g,'')
  return digits.length>=5&&digits.length<=15?{ok:true,method:d.method,masked:'•••• '+digits.slice(-4)}:{ok:false}
}
