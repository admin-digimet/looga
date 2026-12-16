import {SUPABASE_URL,SUPABASE_ANON_KEY} from '@/lib/constants';
import {useAuthStore} from '@/lib/store/authStore';
import type {FavoriteSyncAdapter} from '../../../packages/event-ui/favorites-sync';
import {createFavoriteSession} from '../../../packages/event-ui/favorite-session';
const freshToken=createFavoriteSession(()=>{const a=useAuthStore.getState();return {accountId:!a.isLoading&&a.isAuthenticated?a.user?.id??null:null,token:a.token,refreshToken:a.refreshToken};},captured=>useAuthStore.getState().refreshFavoriteSession(captured));
export const favoritesRemoteEnabled=process.env.NEXT_PUBLIC_LOOGA_FAVORITES_SYNC!=='false';
function active(id:string){const a=useAuthStore.getState();return !a.isLoading&&a.isAuthenticated&&a.user?.id===id;}
export async function accountHeaders(id:string,signal:AbortSignal):Promise<Record<string,string>>{
 if(!active(id)||signal.aborted)throw Error('Inactive favorite session');
 const token=await freshToken(id,signal);
 if(!active(id)||signal.aborted)throw Error('Inactive favorite session');
 return {apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'};
}
export const favoritesApi:FavoriteSyncAdapter={
 async read(id,signal){
 const ids:string[]=[];let offset=0;
 while(true){
 if(!favoritesRemoteEnabled)throw Error('Disabled');const h=await accountHeaders(id,signal);
 const query=new URLSearchParams({select:'event_id',user_id:'eq.'+id,order:'event_id.asc',limit:'100',offset:String(offset)});
 const res=await fetch(SUPABASE_URL+'/rest/v1/favorites?'+query,{headers:{...h,Prefer:'count=exact'},signal,cache:'no-store'});
 if(!res.ok)throw Error('Favorite read failed');
 const rows=await res.json() as {event_id:string}[];
 const total=Number(res.headers.get('Content-Range')?.split('/')[1]);
 if(!Number.isSafeInteger(total)||total<0||!Array.isArray(rows))throw Error('Incomplete favorites');
 ids.push(...rows.map(x=>x.event_id));offset+=rows.length;
 if(offset>=total)return ids;
 if(!rows.length)throw Error('Incomplete favorites');
 }
 },
 async write(id,op,signal){
 if(!favoritesRemoteEnabled)throw Error('Disabled');const h=await accountHeaders(id,signal);
 const params=new URLSearchParams(op.present?{on_conflict:'user_id,event_id'}:{user_id:'eq.'+id,event_id:'eq.'+op.eventId});
 const res=await fetch(SUPABASE_URL+'/rest/v1/favorites?'+params,{method:op.present?'POST':'DELETE',headers:{...h,Prefer:op.present?'resolution=ignore-duplicates,return=minimal':'return=minimal'},body:op.present?JSON.stringify({user_id:id,event_id:op.eventId}):undefined,signal});
 if(!res.ok)throw Error('Favorite write failed');
 }
};

import type {PurchaseSignalRow} from '../../../packages/event-ui/purchase-affinity';
/** Read-only, minimal ticket projection, no payment or QR code fields. */
export async function getPurchaseSignals(id:string,signal:AbortSignal):Promise<PurchaseSignalRow[]>{
 const rows:PurchaseSignalRow[]=[];let offset=0;
 while(true){
 if(!active(id)||signal.aborted)throw Error('Inactive account');
 const token=await freshToken(id,signal);
 if(!active(id)||signal.aborted)throw Error('Inactive account');
 const params=new URLSearchParams({select:'event_id,status,event:events(category)',user_id:'eq.'+id,status:'in.(valid,used)',order:'id.asc',limit:'100',offset:String(offset)});
 const res=await fetch(SUPABASE_URL+'/rest/v1/tickets?'+params,{headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token,Prefer:'count=exact'},signal});
 if(!res.ok)throw Error('Purchase signals unavailable');
 const page=await res.json() as PurchaseSignalRow[];
 const total=Number(res.headers.get('Content-Range')?.split('/')[1]);
 if(!Array.isArray(page)||!Number.isSafeInteger(total)||total<0||!active(id)||signal.aborted)throw Error('Incomplete purchase signals');
 rows.push(...page);offset+=page.length;
 if(offset>=total)return rows;
 if(!page.length)throw Error('Incomplete purchase signals');
 }
}
