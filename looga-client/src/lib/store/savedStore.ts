import {create} from 'zustand';
import {AppState} from 'react-native';
import {storage} from './mmkv';
import {useAuthStore} from './authStore';
import {favoritesApi,favoritesRemoteEnabled} from '../api/favorites';
import {getEventById} from '../api/events';
import type {Event} from '@/types/event';
import {createFavoriteSync,decodeFavorites,favoriteScopeKey,setFavorite,visibleFavoriteIds,type FavoriteScope,type FavoriteSnapshot} from '../../../../packages/event-ui/favorites-sync';
import {legacyFavoriteIds,recoverFavorites} from '../../../../packages/event-ui/favorites-migration';
const guestKey=favoriteScopeKey({kind:'guest'});
function recoveryIds(){return [...new Set([...legacyFavoriteIds(storage.getString('looga_saved_events')),...visibleFavoriteIds(read(guestKey))])];}
interface SavedState {
 recoveryCount:number;
 recoverLocal:()=>boolean;
 dismissRecovery:()=>void;
 savedEvents:Event[]; savedIds:string[]; ready:boolean; scopeKey:string|null; pending:number;
 status:'local'|'syncing'|'synced'|'error'; detailsFailed:boolean;
 toggle:(event:Event)=>void; isSaved:(id:string)=>boolean; loadSaved:()=>void; sync:()=>Promise<void>;
}
function scope():FavoriteScope|null{
 const a=useAuthStore.getState();if(a.isLoading)return null;
 if(a.isAuthenticated)return a.user?.id?{kind:'account',id:a.user.id}:null;
 return {kind:'guest'};
}
function read(key:string){return decodeFavorites(storage.getString(key))}
function write(key:string,s:FavoriteSnapshot){storage.set(key,JSON.stringify(s))}
function active(id:string){const s=scope();return s?.kind==='account'&&s.id===id}
function cache(key:string):Event[]{try{const v=JSON.parse(storage.getString(key+':events')??'[]');return Array.isArray(v)?v.filter((e:Event)=>e&&typeof e.id==='string'):[]}catch{return []}}
let generation=0;
function publish(key:string,s:FavoriteSnapshot){
 if(useSavedStore.getState().scopeKey!==key)return;
 const ids=visibleFavoriteIds(s),byId=new Map(cache(key).map(e=>[e.id,e]));
 useSavedStore.setState({savedIds:ids,savedEvents:ids.flatMap(id=>byId.has(id)?[byId.get(id)!]:[]),pending:s.pending.length});
}
async function refreshDetails(key:string){
 const request=++generation;
 const ids=useSavedStore.getState().savedIds.slice();
 const results=await Promise.allSettled(ids.map(id=>getEventById(id)));
 if(request!==generation||useSavedStore.getState().scopeKey!==key)return;
 const old=new Map(cache(key).map(e=>[e.id,e]));
 const events=results.flatMap((v,i)=>v.status==='fulfilled'&&v.value.id===ids[i]?[v.value]:old.has(ids[i])?[old.get(ids[i])!]:[]);
 const current=new Set(useSavedStore.getState().savedIds);
 try{storage.set(key+':events',JSON.stringify(events.filter(e=>current.has(e.id))));publish(key,read(key));useSavedStore.setState({detailsFailed:results.some(v=>v.status==='rejected')});}catch{useSavedStore.setState({detailsFailed:true})}
}
const coordinator=createFavoriteSync(favoritesApi,{
 active,current:id=>read(favoriteScopeKey({kind:'account',id})),
 update(id,fn){if(!active(id))throw Error('Inactive account');const key=favoriteScopeKey({kind:'account',id}),next=fn(read(key));write(key,next);publish(key,next);}
});
export const useSavedStore=create<SavedState>((set,get)=>({
 recoveryCount:0,savedEvents:[],savedIds:[],ready:false,scopeKey:null,pending:0,status:'local',detailsFailed:false,
 dismissRecovery(){set({recoveryCount:0});},
 recoverLocal(){const s=scope(),key=get().scopeKey;if(!s||!key||!get().ready||favoriteScopeKey(s)!==key)return false;
 try{const ids=recoveryIds();const next=recoverFavorites(read(key),ids,s);write(key,next);publish(key,next);set({recoveryCount:0});void get().sync();return true;}catch{set({status:'error'});return false;}
 },
 loadSaved(){refreshScope();},
 toggle(event){const s=scope(),key=get().scopeKey;if(!s||!key||!get().ready||favoriteScopeKey(s)!==key)return;
 try{const snapshot=read(key),present=!visibleFavoriteIds(snapshot).includes(event.id.toLowerCase()),next=setFavorite(snapshot,event.id,present,s);const details=cache(key).filter(e=>e.id!==event.id);if(present)details.push(event);write(key,next);storage.set(key+':events',JSON.stringify(details));publish(key,next);void get().sync();}catch{set({status:'error'});}
 },
 isSaved:id=>get().savedIds.includes(id.toLowerCase()),
 async sync(){const s=scope(),key=get().scopeKey;if(!key||!s||favoriteScopeKey(s)!==key)return;
 if(!favoritesRemoteEnabled||s.kind!=='account'){void refreshDetails(key);return}
 set({status:'syncing'});
 try{await coordinator.sync(s.id);if(active(s.id)&&get().scopeKey===key){set({status:'synced'});void refreshDetails(key);if(read(key).pending.length)void get().sync();}}catch{if(active(s.id)&&get().scopeKey===key)set({status:'error'});}
 }
}));
function refreshScope(){
 const s=scope();let key:string|null=null;try{key=s?favoriteScopeKey(s):null}catch{}
 if(useSavedStore.getState().scopeKey===key&&useSavedStore.getState().ready)return;
 generation++;coordinator.cancel();useSavedStore.setState({savedEvents:[],savedIds:[],ready:false,scopeKey:key,pending:0,status:'local',detailsFailed:false});
 if(!key)return;
 try{publish(key,read(key));useSavedStore.setState({ready:true,recoveryCount:recoveryIds().filter(id=>!visibleFavoriteIds(read(key)).includes(id)).length});void useSavedStore.getState().sync();}catch{useSavedStore.setState({status:'error'})}
}
useAuthStore.subscribe(refreshScope);
AppState.addEventListener('change',state=>{if(state==='active')void useSavedStore.getState().sync()});
refreshScope();
