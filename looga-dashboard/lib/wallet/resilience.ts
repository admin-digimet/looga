import type {WalletDataState} from './types'
export type Connectivity='online'|'offline'|'recovering'
export function resilienceState(state:WalletDataState,authorized:boolean,connectivity:Connectivity,retrying:boolean):WalletDataState{
  if(!authorized||state.state==='restricted')return {state:'restricted',message:'Accès restreint.'}
  if(connectivity==='offline'||(connectivity==='recovering'&&!retrying))return {state:'unavailable',message:'Connexion indisponible.'}
  if(connectivity==='recovering'&&retrying)return {state:'loading'}
  return state
}
export function canRetry(state:WalletDataState,authorized:boolean,online:boolean,pending:boolean){
  return authorized&&online&&!pending&&state.state==='unavailable'
}
