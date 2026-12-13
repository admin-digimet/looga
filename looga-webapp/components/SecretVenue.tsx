'use client'
import {useEffect,useState} from 'react'
import {useAuthStore} from '@/lib/store/authStore'
import {SUPABASE_URL,SUPABASE_ANON_KEY} from '@/lib/constants'

type Venue = {location_name:string; location_address:string|null; latitude:number|null; longitude:number|null}

export function SecretVenue({id}:{id:string}) {
  const token = useAuthStore(s=>s.token)
  const [result,setResult] = useState<{id:string;token:string;venue:Venue|null;error?:boolean}>()
  useEffect(()=>{
    if (!token) return
    let controller: AbortController | undefined
    function clear() {
      controller?.abort()
      setResult(undefined)
    }
    async function check() {
      clear()
      if (!token || document.hidden) return
      controller = new AbortController()
      const {signal} = controller
      // PostgREST checks the session and private_location_read on every request.
      const query = new URLSearchParams({event_id:'eq.'+id,select:'location_name,location_address,latitude,longitude'})
      try {
        const res = await fetch(SUPABASE_URL+'/rest/v1/event_private_locations?'+query,{
          signal,cache:'no-store',headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+token}
        })
        if (!res.ok) throw Error()
        const [venue] = await res.json()
        if (!signal.aborted) setResult({id,token,venue})
      } catch {
        if (!signal.aborted) setResult({id,token,venue:null,error:true})
      }
    }
    void check()
    document.addEventListener('visibilitychange',check)
    return ()=>{controller?.abort();document.removeEventListener('visibilitychange',check)}
  },[id,token])
  const current = result && result.id===id && result.token===token ? result : undefined
  const venue = current?.venue
  const query = venue && venue.latitude!=null && venue.longitude!=null
    ? [venue.latitude,venue.longitude].join(',') : [venue?.location_name,venue?.location_address].filter(Boolean).join(', ')
  return <section id="lieu" className="rounded-xl border border-white/15 p-5 space-y-2" aria-live="polite">
    <h2 className="font-bold">Lieu secret</h2>
    {venue ? <><p>{venue.location_name}</p><p>{venue.location_address}</p>
      <a target="_blank" rel="noreferrer" className="underline" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(query)}>Voir sur la carte</a></>
      : <p>{!token ? 'Connecte-toi avec le compte associé au billet pour voir le lieu.' : !current ? 'Vérification du billet…' : current.error ? 'Vérification impossible. Recharge la page.' : 'Adresse réservée aux détenteurs de billets.'}</p>}
  </section>
}
