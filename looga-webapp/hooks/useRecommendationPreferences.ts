'use client';
import {useEffect,useState} from 'react';
import {useAuthStore} from '@/lib/store/authStore';
import {defaultPreferences,decodePreferences,normalizePreferences,preferenceKey,type VisitorPreferences} from '../../packages/event-ui/visitor-preferences';

const listeners=new Set<()=>void>();
function notify(){for(const listener of listeners)listener();}
export function useRecommendationPreferences(){
 const id=useAuthStore(s=>!s.isLoading&&s.isAuthenticated?s.user?.id:null);
 const key=id?preferenceKey(String(id)):null;
 const [record,setRecord]=useState<{key:string;value:VisitorPreferences}|null>(null);
 const [error,setError]=useState(false);
 useEffect(()=>{const reload=()=>{setError(false);if(!key){setRecord(null);return;}try{setRecord({key,value:decodePreferences(localStorage.getItem(key))});}catch{setRecord({key,value:defaultPreferences()});setError(true);}};reload();listeners.add(reload);const onStorage=(event:StorageEvent)=>{if(event.key===key||event.key===null)reload();};window.addEventListener('storage',onStorage);return()=>{listeners.delete(reload);window.removeEventListener('storage',onStorage);};},[key]);
 const ready=!!key&&record?.key===key;
 const preferences=ready&&record?record.value:defaultPreferences();
 function save(value:VisitorPreferences){const auth=useAuthStore.getState();if(!key||!ready||auth.isLoading||!auth.isAuthenticated||!auth.user||preferenceKey(String(auth.user.id))!==key)return false;const next=normalizePreferences(value);try{localStorage.setItem(key,JSON.stringify(next));setRecord({key,value:next});setError(false);notify();return true;}catch{setError(true);return false;}}
 function reset(){const auth=useAuthStore.getState();if(!key||!ready||auth.isLoading||!auth.isAuthenticated||!auth.user||preferenceKey(String(auth.user.id))!==key)return false;try{localStorage.removeItem(key);setRecord({key,value:defaultPreferences()});setError(false);notify();return true;}catch{setError(true);return false;}}
 return {preferences,ready,error,save,reset,accountKey:ready?key:null};
}
