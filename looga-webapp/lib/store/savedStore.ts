'use client';
import {create} from 'zustand';
import {useAuthStore} from './authStore';
import {favoritesApi,favoritesRemoteEnabled} from '../api/favorites';
import {createFavoriteSync,decodeFavorites,emptyFavorites,favoriteScopeKey,setFavorite,visibleFavoriteIds,type FavoriteScope,type FavoriteSnapshot} from '../../../packages/event-ui/favorites-sync';
import {legacyFavoriteIds,recoverFavorites} from '../../../packages/event-ui/favorites-migration';
const guestKey=favoriteScopeKey({kind:'guest'});
function recoveryIds(){return [...new Set([...legacyFavoriteIds(localStorage.getItem('looga_saved_events')),...visibleFavoriteIds(read(guestKey))])];}
interface SavedState {
 recoveryCount:number;
 recoverLocal:()=>Promise<boolean>;
 dismissRecovery:()=>void;
 saved:string[];
 ready:boolean;
 scopeKey:string|null;
 pending:number;
 status:'local'|'syncing'|'synced'|'error';
 toggle:(id:string)=>void;
 isSaved:(id:string)=>boolean;
 clear:()=>void;
 sync:()=>Promise<void>;
}
function scope():FavoriteScope|null{
 const a=useAuthStore.getState();
 if(a.isLoading)return null;
 if(a.isAuthenticated)return a.user?.id?{kind:'account',id:a.user.id}:null;
 return {kind:'guest'};
}
function read(key:string):FavoriteSnapshot{
 return decodeFavorites(localStorage.getItem(key));
}
function active(id:string){const s=scope();return s?.kind==='account'&&s.id===id;}
function write(key:string,s:FavoriteSnapshot){localStorage.setItem(key,JSON.stringify(s));}
// One exclusive browser lock for every read-modify-write and remote drain in this scope.
async function locked<T>(key:string,work:()=>T|Promise<T>):Promise<T>{
 if(typeof navigator==='undefined'||!navigator.locks)throw Error('Favorite storage locking unavailable');
 return navigator.locks.request(key+':exclusive',{mode:'exclusive'},work);
}
function sameScope(key:string){const s=scope();return !!s&&favoriteScopeKey(s)===key&&useSavedStore.getState().scopeKey===key;}
function publish(key:string,s:FavoriteSnapshot){
 if(useSavedStore.getState().scopeKey===key)useSavedStore.setState({saved:visibleFavoriteIds(s),pending:s.pending.length});
}
const coordinator=createFavoriteSync(favoritesApi,{
 active,
 current:id=>read(favoriteScopeKey({kind:'account',id})),
 update(id,fn){if(!active(id))throw Error('Inactive account');const key=favoriteScopeKey({kind:'account',id});const s=fn(read(key));write(key,s);publish(key,s);}
});
export const useSavedStore=create<SavedState>((set,get)=>({
 recoveryCount:0,saved:[],ready:false,scopeKey:null,pending:0,status:'local',
 dismissRecovery(){set({recoveryCount:0});},
 async recoverLocal(){const s=scope(),key=get().scopeKey;if(!s||!key||!get().ready||favoriteScopeKey(s)!==key)return false;
 try{await locked(key,()=>{if(!sameScope(key))throw Error('Inactive scope');const ids=recoveryIds();const next=recoverFavorites(read(key),ids,s);write(key,next);publish(key,next);set({recoveryCount:0});});void get().sync();return true;}catch{if(sameScope(key))set({status:'error'});return false;}
 },
 async toggle(id){const s=scope(),key=get().scopeKey;if(!s||!key||!get().ready||favoriteScopeKey(s)!==key)return;
 try{await locked(key,()=>{if(!sameScope(key))throw Error('Inactive scope');const current=read(key),next=setFavorite(current,id,!visibleFavoriteIds(current).includes(id.toLowerCase()),s);write(key,next);publish(key,next);});void get().sync();}catch{if(sameScope(key))set({status:'error'});}
 },
 isSaved:id=>get().saved.includes(id),
 async clear(){const s=scope(),key=get().scopeKey;if(!s||!key||!get().ready||favoriteScopeKey(s)!==key)return;
 try{await locked(key,()=>{if(!sameScope(key))throw Error('Inactive scope');let next=read(key);for(const id of visibleFavoriteIds(next))next=setFavorite(next,id,false,s);write(key,next);publish(key,next);});void get().sync();}catch{if(sameScope(key))set({status:'error'});}
 },
 async sync(){const s=scope(),key=get().scopeKey;if(!favoritesRemoteEnabled||s?.kind!=='account'||!key||favoriteScopeKey(s)!==key)return;
 set({status:'syncing'});
 try{await locked(key,async()=>{if(!sameScope(key))throw Error('Inactive scope');await coordinator.sync(s.id);});if(active(s.id)&&get().scopeKey===key){set({status:'synced'});if(read(key).pending.length)void get().sync();}}catch{if(active(s.id)&&get().scopeKey===key)set({status:'error'});}
 }
}));
function refreshScope(){
 const s=scope();let key:string|null=null;
 try{key=s?favoriteScopeKey(s):null;}catch{}
 if(useSavedStore.getState().scopeKey===key&&useSavedStore.getState().ready)return;
 coordinator.cancel();
 useSavedStore.setState({saved:[],scopeKey:key,ready:false,pending:0,recoveryCount:0,status:'local'});
 if(!key)return;
 try{const data=read(key);publish(key,data);useSavedStore.setState({ready:true,recoveryCount:recoveryIds().filter(id=>!visibleFavoriteIds(read(key)).includes(id)).length});void useSavedStore.getState().sync();}catch{useSavedStore.setState({status:'error'});}
}
if(typeof window!=='undefined'){
 useAuthStore.subscribe(refreshScope);
 window.addEventListener('online',()=>void useSavedStore.getState().sync());
 window.addEventListener('focus',()=>void useSavedStore.getState().sync());
 window.addEventListener('storage',event=>{const key=useSavedStore.getState().scopeKey;if(key&&(event.key===key||event.key===null)){try{publish(key,read(key));}catch{useSavedStore.setState({status:'error'});}}});
 refreshScope();
}
