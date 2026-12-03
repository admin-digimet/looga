'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { accountInitials } from '../../../lib/dashboard/account'

export function AccountAvatar({url,name}:{url:string|null;name:string}){
  const [failed,setFailed]=useState<string|null>(null)
  const imageRef=useRef<HTMLImageElement>(null)
  useEffect(()=>{const image=imageRef.current;if(url&&image?.complete&&image.naturalWidth===0)setFailed(url)},[url])
  return <div className="account-avatar">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {url&&failed!==url?<img ref={imageRef} src={url} alt="Photo de profil" onError={()=>setFailed(url)}/>:accountInitials(name)}
  </div>
}

export default function AccountLogout(){
  const router=useRouter()
  const [busy,setBusy]=useState(false),[error,setError]=useState(false)
  async function logout(){
    setBusy(true);setError(false)
    try{
      const {error}=await createClient().auth.signOut()
      if(error)throw error
      router.replace('/login');router.refresh()
    }catch{setError(true)}finally{setBusy(false)}
  }
  return <div><button className="account-logout" type="button" disabled={busy} onClick={logout}>{busy?'Déconnexion…':'Se déconnecter'}</button>{error&&<p className="account-error" role="alert">Déconnexion impossible. Réessaie.</p>}</div>
}
