import {rankRecommendations,type RecommendationEvent} from './recommendations'
import type {RecommendationProfile} from './recommendation-profile'
type Candidate = RecommendationEvent & {viewsCount?:number|null}
export function normalizePublicCandidates<T extends Candidate>(events:readonly T[]):Array<T & {popularity:number|null}> {
 const counts=events.map(e=>e.viewsCount).filter((v):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0)
 const max=counts.reduce((a,b)=>Math.max(a,b),0)
 return events.map(e=>({...e,popularity:typeof e.viewsCount==='number'&&Number.isFinite(e.viewsCount)&&e.viewsCount>=0&&max>0?Math.log1p(e.viewsCount)/Math.log1p(max):null}))
}
export function publicRecommendations<T extends Candidate>(events:readonly T[],asOf:string,profile:RecommendationProfile={enabled:false}){
 // Exclude ineligible candidates before estimating relative popularity.
 const eligible=rankRecommendations(events,{enabled:false,ownedEventIds:profile.ownedEventIds,hiddenEventIds:profile.hiddenEventIds},asOf).map(x=>x.event)
 return rankRecommendations(normalizePublicCandidates(eligible),profile,asOf)
}
