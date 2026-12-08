'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { validateOrganizationName, validateLogoFile } from '../../../lib/dashboard/organization'
import { organizationSections, profileCompletion } from '../../../lib/dashboard/settings'
import { Detail, Notice, SettingsNavigation, Unavailable } from '@/components/settings/SettingsNavigation'
interface Props { initialName: string; initialLogoUrl: string | null; organizerId: string }
function Logo({url,name,preview=false}:{url:string|null;name:string;preview?:boolean}){
  const [failed,setFailed]=useState<string|null>(null)
  const imageRef=useRef<HTMLImageElement>(null)
  useEffect(()=>{const image=imageRef.current;if(url&&image?.complete&&image.naturalWidth===0)setFailed(url)},[url])
  return <div className="settings-logo">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {url&&failed!==url?<img ref={imageRef} src={url} alt={preview?'Aperçu du logo':'Logo de l’organisation'} onError={()=>setFailed(url)}/>:Array.from(name.trim())[0]?.toUpperCase()||'O.'}
  </div>
}

export default function SettingsClient({initialName,initialLogoUrl,organizerId}:Props){
  const router=useRouter()
  const [saved,setSaved]=useState({name:initialName,logo:initialLogoUrl})
  const [active,setActive]=useState(0),[editing,setEditing]=useState(false),[name,setName]=useState(initialName)
  const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<string|null>(null)
  const [saving,setSaving]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(false),[remove,setRemove]=useState(false)
  const completion=profileCompletion(saved.name,saved.logo)
  useEffect(()=>{if(!file){setPreview(null);return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file])
  function begin(){setName(saved.name);setFile(null);setError('');setSuccess(false);setRemove(false);setEditing(true)}
  function cancel(){setName(saved.name);setFile(null);setError('');setEditing(false);setRemove(false)}
  function change(index:number){if(saving||index===active)return;if(editing&&(name!==saved.name||file||remove)&&!window.confirm('Abandonner les modifications non enregistrées ?'))return;cancel();setSuccess(false);setActive(index)}
  async function save(e:React.FormEvent){
    e.preventDefault();if(saving)return
    const clean=active===0?validateOrganizationName(name):saved.name
    if(active===0&&!clean){setError('Le nom doit contenir entre 2 et 120 caractères.');return}
    setSaving(true);setError('');setSuccess(false)
    try{
      const patch:{name?:string;logo_url?:string|null}={}
      if(active===0&&clean&&clean!==saved.name)patch.name=clean
      if(active===1&&remove)patch.logo_url=null
      if(active===1&&file&&!remove){
        const compress=(await import('browser-image-compression')).default
        const image=await compress(file,{maxSizeMB:0.5,maxWidthOrHeight:400,useWebWorker:true,fileType:'image/webp'})
        const {createClient}=await import('@/lib/supabase/client')
        const storage=createClient().storage.from('avatars')
        const path='org/'+organizerId+'/logo.webp'
        const {error:uploadError}=await storage.upload(path,image,{upsert:true,contentType:'image/webp'})
        if(uploadError)throw new Error('Impossible d’importer le logo. Réessaie.')
        patch.logo_url=storage.getPublicUrl(path).data.publicUrl+'?t='+Date.now()
      }
      if(!Object.keys(patch).length){cancel();return}
      const response=await fetch('/api/organizer',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)})
      if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(typeof body.error==='string'?body.error:'Enregistrement impossible.')}
      const result=await response.json().catch(()=>null)
      if(result?.ok!==true)throw new Error('Enregistrement impossible.')
      setSaved({name:patch.name??saved.name,logo:'logo_url' in patch?patch.logo_url??null:saved.logo});setFile(null);setEditing(false);setRemove(false);setSuccess(true);router.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Une erreur est survenue. Réessaie.')}
    finally{setSaving(false)}
  }
  const actions=<div className="settings-actions"><button type="button" onClick={cancel} disabled={saving}>Annuler</button><button type="submit" className="settings-primary" disabled={saving}>{saving?'Enregistrement…':'Enregistrer'}</button></div>
  return <>
    <section className="settings-identity" aria-label="Identité professionnelle"><Logo url={saved.logo} name={saved.name}/><div><h2>{saved.name||'Organisation'}</h2><p>Espace organisateur</p></div></section>
    <section className="settings-panel preferences-completion" aria-labelledby="completion-title">
      <div className="preferences-completion-head"><div><h2 id="completion-title">Complétude du profil</h2><p className="preferences-note">Score partiel · données enregistrées et disponibles</p></div><strong>{completion.minimum} %</strong></div>
      <div className="preferences-progress" role="progressbar" aria-label="Complétude confirmée du profil" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completion.minimum} aria-valuetext={completion.minimum+' % confirmés ; score réel à confirmer jusqu’à '+completion.maximum+' %'}><span style={{width:completion.minimum+'%'}}/></div>
      <p className="preferences-note">Score réel à confirmer : {completion.minimum}–{completion.maximum} %. Trois informations restent non raccordées.</p>
      <div className="preferences-chips">{completion.fields.map(f=><button key={f.label} type="button" disabled={saving} onClick={()=>change(f.section)}><span aria-hidden="true">{f.state==='complete'?'✓':f.state==='missing'?'○':'—'}</span> {f.label} · {f.state==='complete'?'Renseigné':f.state==='missing'?'À compléter':'Indisponible'}</button>)}</div>
    </section>
    <div className="preferences-layout"><SettingsNavigation sections={organizationSections} active={active} onChange={change} locked={saving}/>
    <section className="settings-panel" aria-labelledby="settings-info">
      <h2 id="settings-info">{organizationSections[active]}</h2>
      {success&&<p role="status" className="settings-success">Paramètres enregistrés avec succès.</p>}
      {error&&<p role="alert" className="settings-error">{error}</p>}
      {active===0?<><dl><Detail label="Type d’organisateur"><Unavailable/></Detail></dl>
        {editing?<form onSubmit={save}><label htmlFor="org-name">Nom de l’organisation</label><input id="org-name" value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={120} disabled={saving}/>{actions}</form>:<><dl><Detail label="Nom de l’organisation">{saved.name||'Non renseigné'}</Detail></dl><button type="button" onClick={begin}>Modifier</button></>}
        <dl><Detail label="Description"><Unavailable/></Detail><Detail label="Secteurs d’activité"><Unavailable/></Detail></dl></>
      :active===1?<><dl><Detail label="Logo">{saved.logo?'Logo renseigné':'Aucun logo renseigné'}</Detail></dl>
        {editing?<form onSubmit={save}><div className="settings-logo-row"><Logo url={preview??saved.logo} name={saved.name} preview={!!file}/><div><label htmlFor="org-logo">Modifier le logo</label><p>JPEG, PNG ou WebP · 2 Mo max · 400 × 400 recommandé</p><input id="org-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving||remove} onChange={e=>{const next=e.target.files?.[0];if(!next)return;const message=validateLogoFile(next.type,next.size);if(message){setFile(null);setError(message);e.target.value='';return}setError('');setFile(next)}}/></div></div>
        {remove&&<Notice>Le logo sera retiré du profil à la confirmation. Le fichier historique n’est pas supprimé du stockage.</Notice>}
        {saved.logo&&!remove&&<button type="button" disabled={saving} onClick={()=>{if(window.confirm('Retirer le logo de ton organisation ?')){setRemove(true);setFile(null);setError('')}}}>Retirer le logo</button>}{actions}</form>:<button type="button" onClick={begin}>Modifier</button>}
        <dl><Detail label="Image de couverture"><Unavailable/></Detail></dl><Notice>Couverture facultative · JPEG, PNG ou WebP · 5 Mo maximum · 1600 × 600 recommandé. Aperçu public à raccorder.</Notice></>
      :active===2?<><dl><Detail label="Pays d’activité"><Unavailable/></Detail><Detail label="Ville principale"><Unavailable/></Detail></dl><Notice>La localisation professionnelle est indépendante de tes événements et de ton adresse personnelle.</Notice></>
      :active===3?<><dl><Detail label="Site internet"><Unavailable/></Detail><Detail label="Réseaux sociaux"><Unavailable/></Detail></dl><Notice>Instagram, Facebook, TikTok, WhatsApp Business, LinkedIn, YouTube et X : un compte par plateforme. Aucun numéro personnel publié automatiquement.</Notice></>
      :active===4?<><dl><Detail label="Statut de vérification">Information indisponible</Detail><Detail label="Coordonnées et identité"><Unavailable/></Detail><Detail label="Justificatifs professionnels"><Unavailable/></Detail><Detail label="Condition de reversement">Statut à confirmer</Detail></dl><Notice>La vérification est requise avant le premier reversement selon les règles retenues. Aucun justificatif ne peut être transmis ici actuellement. Les contrôles financiers existants restent applicables.</Notice></>
      :<><Notice>Notifications essentielles : toujours protégées selon les règles retenues. La configuration réelle des canaux n’est pas disponible.</Notice><dl>{['Billetterie','Événements','Équipe et contrôle d’accès','Activité financière','Actualités Looga','Offres commerciales'].map(s=><Detail key={s} label={s}><Unavailable/></Detail>)}<Detail label="Langue">Français</Detail><Detail label="Fuseau horaire">Africa/Abidjan</Detail><Detail label="Format horaire">24 heures</Detail><Detail label="Devise">FCFA (XOF)</Detail><Detail label="Apparence">Warm Premium</Detail></dl><Notice>Préférences générales en consultation seule.</Notice></>}
    </section></div>
    <Link href="/account" className="preferences-cross" onClick={e=>{if(saving||(editing&&(name!==saved.name||file||remove)&&!window.confirm('Abandonner les modifications non enregistrées ?')))e.preventDefault()}}>Gérer mes informations personnelles <span aria-hidden="true">→</span></Link>
  </>
}
