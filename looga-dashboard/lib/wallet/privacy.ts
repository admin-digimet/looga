/** R23.17 — only a boolean preference; never store financial values or identity. */
export const PRIVACY_KEY='looga.wallet.privacy.hidden'
export const MASK='••••••'
export function privacyValue(value:string){return value==='—'?'—':MASK}
export function privacyHistoryState(state:string){return ['ready','refreshing','empty'].includes(state)?'masked':state}
export function privacyPreference(value:unknown,verifiedSameScope:boolean){return !verifiedSameScope||value!=='false'}
