const SUPABASE_URL=process.env.EXPO_PUBLIC_SUPABASE_URL??'';
const SUPABASE_ANON_KEY=process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY??'';
import {useAuthStore} from '@/lib/store/authStore';
import type {FavoriteSyncAdapter} from '../../../../packages/event-ui/favorites-sync';
export const favoritesRemoteEnabled=process.env.EXPO_PUBLIC_LOOGA_FAVORITES_SYNC==='true';
function active(id:string){const a=useAuthStore.getState();return !a.isLoading&&a.isAuthenticated&&a.user?.id===id;}
async function headers(id:string,signal:AbortSignal):Promise<Record<string,string>>{
 if(!favoritesRemoteEnabled||!active(id)||signal.aborted)throw Error('Inactive favorite session');
 // Use captured token; do not refresh across a changing account.
 const token=useAuthStore.getState().token;
 if(!token)throw Error('Missing favorite session');
 const payload=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
 if(payload.sub!==id||payload.exp<=Date.now()/1000||!active(id)||signal.aborted)throw Error('Invalid favorite session');
 return {apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json'};
}
export const favoritesApi:FavoriteSyncAdapter={
 async read(id,signal){
 const ids:string[]=[];let offset=0;
 while(true){
 const h=await headers(id,signal);
 const query=new URLSearchParams({select:'event_id',user_id:'eq.'+id,order:'event_id.asc',limit:'100',offset:String(offset)});
 const res=await fetch(SUPABASE_URL+'/rest/v1/favorites?'+query,{headers:{...h,Prefer:'count=exact'},signal});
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
 const h=await headers(id,signal);
 const params=new URLSearchParams(op.present?{on_conflict:'user_id,event_id'}:{user_id:'eq.'+id,event_id:'eq.'+op.eventId});
 const res=await fetch(SUPABASE_URL+'/rest/v1/favorites?'+params,{method:op.present?'POST':'DELETE',headers:{...h,Prefer:op.present?'resolution=ignore-duplicates,return=minimal':'return=minimal'},body:op.present?JSON.stringify({user_id:id,event_id:op.eventId}):undefined,signal});
 if(!res.ok)throw Error('Favorite write failed');
 }
};
