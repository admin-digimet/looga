import {decodeFavorites,visibleFavoriteIds,setFavorite,type FavoriteSnapshot,type FavoriteScope} from './favorites-sync'
/** Legacy data has no trustworthy owner. Never assign it to an account automatically. */
export function legacyFavoriteIds(raw:string|null|undefined):string[]{
 try{const v=JSON.parse(raw??'null');const rows=Array.isArray(v)?v:Array.isArray(v?.state?.saved)?v.state.saved:[];return decodeFavorites({ids:rows.map((x:unknown)=>typeof x==='string'?x:x&&typeof x==='object'&&'id' in x?x.id:null)}).ids}catch{return []}
}
export function recoverFavorites(snapshot:FavoriteSnapshot,ids:readonly string[],scope:FavoriteScope):FavoriteSnapshot{
 let next=snapshot
 for(const id of decodeFavorites({ids}).ids){if(!next.pending.some(op=>op.eventId===id)&&!visibleFavoriteIds(next).includes(id))next=setFavorite(next,id,true,scope)}
 return next
}
