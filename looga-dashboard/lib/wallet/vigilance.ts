/** R23.16 — Deterministic read-only projection of authorized, already validated data. */
import type { WalletDataState } from './types'
import type { Overview } from './overview'
import { presentPayoutHistory } from './payout-history'

type Level = 'alert'|'attention'|'information'
type Signal = { id: 'V01'|'V02'|'V03'|'V04'|'V05'|'V06'|'V07'; level: Level; count?: number; amount?: number }
export type Vigilance = {state:'loading'|'refreshing'|'restricted'|'unavailable'|'partial'|'ready'; signals: Signal[]}
export function presentVigilance(state:WalletDataState,balance:Overview['balance']):Vigilance {
  if(state.state==='restricted')return {state:'restricted',signals:[{id:'V05',level:'attention'}]}
  if(state.state==='loading'||state.state==='unavailable')return {state:state.state,signals:[]}
  const history=presentPayoutHistory(state)
  const signals:Signal[]=[]
  if(balance.state==='inconsistent')signals.push({id:'V07',level:'alert'})
  if(history.state==='invalid')signals.push({id:'V06',level:'alert'})
  if(balance.state==='restricted'||history.state==='restricted')signals.push({id:'V05',level:'attention'})
  const validHistory=history.state==='ready'||history.state==='refreshing'||history.state==='empty'
  if(validHistory) {
    // Rejected rows are historical facts, not proof of an unresolved incident.
    if(history.groups.rejected.length)signals.push({id:'V04',level:'attention',count:history.groups.rejected.length})
    if(history.groups.progress.length)signals.push({id:'V01',level:'information',count:history.groups.progress.length})
  }
  if(balance.state==='ready'){
    if(balance.value.grossReserved>0)signals.push({id:'V02',level:'information',amount:balance.value.grossReserved})
    if(balance.value.grossAvailable===0)signals.push({id:'V03',level:'information'})
  }
  const complete=balance.state==='ready'&&validHistory
  return {state:state.state==='refreshing'?'refreshing':complete?'ready':'partial',signals}
}
