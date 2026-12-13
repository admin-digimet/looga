/** Account-scoped favorite cache and durable desired-state operations.
 * Storage and authenticated network adapters are supplied by each application.
 */
export type FavoriteOperation={eventId:string;present:boolean;sequence:number}
export type FavoriteSnapshot={ids:string[];pending:FavoriteOperation[];sequence:number}
export type FavoriteScope={kind:'guest'}|{kind:'account';id:string}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const valid=(id:unknown):id is string=>typeof id==='string'&&UUID.test(id)
export const emptyFavorites=():FavoriteSnapshot=>({ids:[],pending:[],sequence:0})
export function favoriteScopeKey(scope:FavoriteScope):string{
 if(scope.kind==='guest')return 'looga_favorites_v2:guest'
 if(!valid(scope.id))throw Error('Invalid account id')
 return 'looga_favorites_v2:account:'+scope.id.toLowerCase()
}
export function decodeFavorites(raw:unknown):FavoriteSnapshot{
 try{
 const v=typeof raw==='string'?JSON.parse(raw):raw
 if(!v||typeof v!=='object')return emptyFavorites()
 const ids=[...new Set<string>((Array.isArray(v.ids)?v.ids:[]).filter(valid).map((x:string)=>x.toLowerCase()))]
 const pending:FavoriteOperation[]=[]
 for(const op of Array.isArray(v.pending)?v.pending:[]){
 if(op&&valid(op.eventId)&&typeof op.present==='boolean'&&Number.isSafeInteger(op.sequence)&&op.sequence>0)
 pending.push({eventId:op.eventId.toLowerCase(),present:op.present,sequence:op.sequence})
 }
 pending.sort((a,b)=>a.sequence-b.sequence)
 const sequence=Math.max(Number.isSafeInteger(v.sequence)&&v.sequence>=0?v.sequence:0,...pending.map(x=>x.sequence))
 return {ids,pending,sequence}
 }catch{return emptyFavorites()}
}
export function visibleFavoriteIds(snapshot:FavoriteSnapshot):string[]{
 const ids=new Set(snapshot.ids)
 for(const op of snapshot.pending){if(op.present)ids.add(op.eventId);else ids.delete(op.eventId)}
 return [...ids]
}
export function setFavorite(snapshot:FavoriteSnapshot,eventId:string,present:boolean,scope:FavoriteScope):FavoriteSnapshot{
 if(!valid(eventId))throw Error('Invalid event id')
 eventId=eventId.toLowerCase()
 if(scope.kind==='guest'){const ids=new Set(visibleFavoriteIds(snapshot));if(present)ids.add(eventId);else ids.delete(eventId);return {ids:[...ids],pending:[],sequence:snapshot.sequence}}
 if(snapshot.sequence>=Number.MAX_SAFE_INTEGER)throw Error('Favorite sequence exhausted')
 const sequence=snapshot.sequence+1
 return {...snapshot,sequence,pending:[...snapshot.pending.filter(op=>op.eventId!==eventId),{eventId,present,sequence}]}
}
export function acknowledgeFavorite(snapshot:FavoriteSnapshot,operation:FavoriteOperation):FavoriteSnapshot{
 const ids=new Set(snapshot.ids)
 if(operation.present)ids.add(operation.eventId);else ids.delete(operation.eventId)
 return {...snapshot,ids:[...ids],pending:snapshot.pending.filter(op=>op.sequence!==operation.sequence)}
}
export function replaceRemoteFavorites(snapshot:FavoriteSnapshot,ids:readonly string[]):FavoriteSnapshot{
 if(!ids.every(valid))throw Error('Invalid remote favorites')
 return {...snapshot,ids:[...new Set(ids.map(x=>x.toLowerCase()))]}
}
export interface FavoriteSyncAdapter {
 /** Must check captured account and session before each call. */
 read(accountId:string,signal:AbortSignal):Promise<string[]>
 write(accountId:string,operation:FavoriteOperation,signal:AbortSignal):Promise<void>
}
export interface FavoriteSyncState {
 /** Must atomically read/write durable storage for the captured account only. */
 current(accountId:string):FavoriteSnapshot
 update(accountId:string,transform:(snapshot:FavoriteSnapshot)=>FavoriteSnapshot):void
 active(accountId:string):boolean
}
/** One serial drain per account per coordinator; no implicit guest import. */
export function createFavoriteSync(adapter:FavoriteSyncAdapter,state:FavoriteSyncState){
 let running:{accountId:string;controller:AbortController;promise:Promise<void>}|null=null
 function cancel(){running?.controller.abort()}
 function sync(accountId:string):Promise<void>{
 if(!valid(accountId)||!state.active(accountId))return Promise.reject(Error('Inactive account'))
 if(running){
 if(running.accountId===accountId&&!running.controller.signal.aborted)return running.promise
 running.controller.abort()
 return running.promise.catch(()=>{}).then(()=>sync(accountId))
 }
 const controller=new AbortController(),signal=controller.signal
 const guard=()=>{if(signal.aborted||!state.active(accountId))throw Error('Favorite synchronization cancelled')}
 const promise=Promise.resolve().then(async()=>{
 guard()
 while(true){
 const op=state.current(accountId).pending[0]
 if(!op)break
 guard();await adapter.write(accountId,op,signal);guard()
 state.update(accountId,s=>acknowledgeFavorite(s,op))
 }
 guard();const remote=await adapter.read(accountId,signal);guard()
 state.update(accountId,s=>replaceRemoteFavorites(s,remote))
 // New local changes made during the read remain pending for the next drain.
 }).finally(()=>{if(running?.controller===controller)running=null})
 running={accountId,controller,promise}
 return promise
 }
 return {sync,cancel}
}
