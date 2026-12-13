import {getEventLifecycle} from '../event-time/lifecycle'
export type FavoritePeriod='active'|'history'|'unavailable'
export type FavoriteEventInfo={id:string;status?:string;startAt?:string|null;endAt?:string|null;timezone?:string|null;date:string;time:string}
export function favoritePeriod(event:FavoriteEventInfo|undefined,asOf:string):FavoritePeriod{
 if(!event||event.status==='draft')return 'unavailable'
 if(event.status==='cancelled'||event.status==='past')return 'history'
 if(event.status!=='published')return 'unavailable'
 const lifecycle=getEventLifecycle({status:event.status,start_at:event.startAt,end_at:event.endAt,timezone:event.timezone,event_date:event.date,event_time:event.time},asOf)
 return lifecycle==='past'?'history':lifecycle==='upcoming'||lifecycle==='live'?'active':'unavailable'
}
export function favoriteHistory<T extends FavoriteEventInfo>(ids:readonly string[],events:readonly T[],asOf:string){
 const byId=new Map(events.map(e=>[e.id,e]))
 return [...new Set(ids)].map(id=>{const event=byId.get(id);const period=favoritePeriod(event,asOf);return {id,period,event:period==='unavailable'?undefined:event}})
}
