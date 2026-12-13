import {categoryValue} from './category-catalog'
import type {RecommendationEvent} from './recommendations'
import type {RecommendationProfile} from './recommendation-profile'
import {normalizeRecommendationProfile} from './recommendation-profile'

type Ranked<T> = {event:T;score:number}
/** Select up to ten distinct eligible events, preserving ranking within each bucket.
 * Seven affinity slots, two discovery slots and one verified recent publication.
 * Empty buckets fall back to the original ranking. Public feeds keep their ranking.
 */
export function diversifyRecommendations<T extends RecommendationEvent>(ranked:readonly Ranked<T>[],profile:RecommendationProfile,asOf:string):Ranked<T>[] {
 const unique=[...new Map(ranked.map(row=>[row.event.id,row])).values()]
 const p=normalizeRecommendationProfile(profile)
 const preferred=new Set([...p.categories.keys(),...p.favorites.keys(),...p.purchases.keys()])
 if(!p.enabled||preferred.size===0)return unique.slice(0,10)
 const now=Date.parse(asOf)
 if(!Number.isFinite(now))throw Error('Invalid reference time')
 const selected:Ranked<T>[]=[]
 const used=new Set<string>()
 const take=(rows:readonly Ranked<T>[],count:number)=>{
  let n=0
  for(const row of rows){if(n>=count||selected.length>=10)break;if(used.has(row.event.id))continue;used.add(row.event.id);selected.push(row);n++}
 }
 const affinity=unique.filter(row=>{const cat=categoryValue(row.event.category);return !!cat&&preferred.has(cat)})
 const discovery=unique.filter(row=>{const cat=categoryValue(row.event.category);return !!cat&&!preferred.has(cat)})
 const recent=unique.filter(row=>{const published=Date.parse(row.event.publishedAt??'');return Number.isFinite(published)&&published<=now&&now-published<=14*86400000})
 // Reserve the scarce novelty slot first, then select other buckets without duplicates.
 take(recent,1)
 const novelty=selected.splice(0)
 take(affinity,7)
 take(discovery,2)
 selected.push(...novelty)
 take(unique,10-selected.length)
 return selected
}
