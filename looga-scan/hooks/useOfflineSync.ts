import { Alert } from 'react-native'
import { useAuthStore } from '@/lib/store/authStore'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { binding } from '@/lib/api/scan'
import { useScanStore } from '@/lib/store/scanStore'

// Never inspect or replay old MMKV queues. Renew only a live binding after a fresh Auth exchange.
export function useOfflineSync(eventId?:string){
  const cache=useQueryClient()
  useEffect(()=>{
    if(!eventId)return
    let disposed=false
    let expiry: ReturnType<typeof setTimeout> | undefined
    let warning: ReturnType<typeof setTimeout> | undefined
    let deadline=0
    const cancelTimers=()=>{clearTimeout(expiry);clearTimeout(warning)}
    async function refresh(){
      try {
        const next=await binding(eventId!,true)
        if(disposed||useScanStore.getState().activeEvent?.id!==eventId)return
        const end=Date.parse(next.until)
        if(!Number.isFinite(end))throw new Error('Échéance indisponible')
        if(end!==deadline){
          cancelTimers()
          deadline=end
          const active=()=>!disposed && useScanStore.getState().activeEvent?.id===eventId &&
            useAuthStore.getState().user?.id===next.staff && useScanStore.getState().scope===next.scope
          const remaining=Math.max(0,end-Date.now())
          warning=setTimeout(()=>{
            if(active()) Alert.alert('Session Scan', 'Reconnexion requise dans moins de deux minutes. Prévoyez un relais à l’entrée.')
          },Math.max(0,remaining-120000))
          expiry=setTimeout(()=>{
            if(!active())return
            cache.clear()
            void useAuthStore.getState().logout().catch(()=>undefined)
            Alert.alert('Session Scan terminée', 'Reconnectez-vous puis sélectionnez votre événement.')
          },remaining)
        }
        const previous=useScanStore.getState().scope
        if(previous!==next.scope){
          cache.clear()
          useScanStore.setState({scope:next.scope,scanHistory:[],scanCount:0,refusedCount:0})
        }
        if(!disposed)useScanStore.getState().setOffline(false)
      }catch{
        if(disposed)return
        cache.clear()
        useScanStore.getState().setOffline(true)
        useScanStore.getState().clearEvent()
      }
    }
    void refresh()
    const timer=setInterval(refresh,240000)
    return ()=>{disposed=true;cancelTimers();clearInterval(timer)}
  },[eventId,cache])
}
