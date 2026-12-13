'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { accountSections } from '../../../lib/dashboard/settings'
import { Detail, Notice, SettingsNavigation, Unavailable, PreferenceIcon } from '@/components/settings/SettingsNavigation'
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

type Contact={value:string;status:string}
export function AccountWorkspace({name,avatar,email,phone,providers,available}:{name:string;avatar:string|null;email:Contact;phone:Contact;providers:string[];available:boolean}){
 const [active,setActive]=useState(0)
 return <>
  <section className="account-identity" aria-label="Identité personnelle"><AccountAvatar url={avatar} name={name}/><div><h2>{name||'Mon profil'}</h2><p>Organisateur</p></div><button className="preferences-header-action" disabled type="button" aria-label="Modifier la photo — indisponible actuellement" title="Indisponible actuellement"><PreferenceIcon name="Photo"/></button></section>
  <div className="preferences-layout"><SettingsNavigation sections={accountSections} active={active} onChange={setActive}/>
   <section className="account-panel" aria-labelledby="account-section-title"><h2 id="account-section-title">{accountSections[active]}</h2>
    {active===0?<><dl><Detail label="Nom complet">{name||(available?'Non renseigné':'Indisponible')}</Detail><Detail label="Nom"><Unavailable/></Detail><Detail label="Prénom(s)"><Unavailable/></Detail><Detail label="Date de naissance"><Unavailable/></Detail><Detail label="Rôle">Organisateur</Detail></dl><Notice>La modification des informations personnelles n’est pas disponible actuellement.</Notice></>
    :active===1?<><dl>{([['Adresse e-mail',email],['Téléphone',phone]] as const).map(([label,contact])=><div key={label}><dt>{label}</dt><dd>{contact.value||(contact.status==='Vérification indisponible'||!available?'Indisponible':'Non renseigné')}</dd>{contact.status&&<dd className="account-contact-status" data-status={contact.status}>{contact.status}</dd>}</div>)}</dl><Notice>Modification des coordonnées indisponible actuellement. Les informations personnelles ne sont pas publiées automatiquement.</Notice></>
    :active===2?<><dl><Detail label="Fournisseur de connexion">{providers.join(' · ')||'Information indisponible'}</Detail><Detail label="Modifier le mot de passe"><Unavailable/></Detail></dl><Notice>Le nouveau parcours de sécurité devra respecter la politique de 12 caractères minimum et la confirmation d’identité.</Notice></>
    :active===3?<><dl><Detail label="Conditions générales"><Unavailable/></Detail><Detail label="Politique de confidentialité"><Unavailable/></Detail><Detail label="Mes données personnelles"><Unavailable/></Detail></dl><Notice>Les demandes d’accès et de rectification nécessitent un parcours sécurisé. Aucun document contractuel non vérifié n’est présenté.</Notice></>
    :<><AccountLogout/><dl><Detail label="Demander la fermeture du compte"><Unavailable/></Detail></dl><Notice>La fermeture nécessite un examen de Looga. Elle ne supprime pas automatiquement les événements, billets ou historiques financiers.</Notice></>}
   </section></div>
   <Link href="/settings" className="preferences-cross" aria-label="Mon organisation — Gère ton identité professionnelle et tes préférences."><span className="preferences-cross-icon"><PreferenceIcon name="Organisation"/></span><span className="preferences-cross-copy"><strong>Mon organisation</strong><small>Gère ton identité professionnelle et tes préférences.</small></span><PreferenceIcon name="Flèche"/></Link>
 </>
}
