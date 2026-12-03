'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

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
