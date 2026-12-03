'use client'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { validateOrganizationName, validateLogoFile } from '../../../lib/dashboard/organization'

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
  const [editing,setEditing]=useState(false),[name,setName]=useState(initialName)
  const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState<string|null>(null)
  const [saving,setSaving]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState(false)
  useEffect(()=>{if(!file){setPreview(null);return}const url=URL.createObjectURL(file);setPreview(url);return()=>URL.revokeObjectURL(url)},[file])
  function begin(){setName(saved.name);setFile(null);setError('');setSuccess(false);setEditing(true)}
  function cancel(){setName(saved.name);setFile(null);setError('');setEditing(false)}
  async function save(e:React.FormEvent){
    e.preventDefault()
    if(saving)return
    const clean=validateOrganizationName(name)
    if(!clean){setError('Le nom doit contenir entre 2 et 120 caractères.');return}
    setSaving(true);setError('');setSuccess(false)
    try{
      const patch:{name?:string;logo_url?:string}={}
      if(clean!==saved.name)patch.name=clean
      if(file){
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
      {
        const response=await fetch('/api/organizer',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(patch)})
        if(!response.ok){const body=await response.json().catch(()=>({}));throw new Error(typeof body.error==='string'?body.error:'Enregistrement impossible.')}
      }
      setSaved({name:clean,logo:patch.logo_url??saved.logo});setFile(null);setEditing(false);setSuccess(true);router.refresh()
    }catch(e){setError(e instanceof Error?e.message:'Une erreur est survenue. Réessaie.')}
    finally{setSaving(false)}
  }
  return <>
    <section className="settings-identity" aria-label="Identité professionnelle">
      <Logo url={saved.logo} name={saved.name}/><h2>{saved.name||'Organisation'}</h2><p>Espace organisateur</p>
    </section>
    {success&&<p role="status" className="settings-success">Paramètres enregistrés avec succès.</p>}
    <section className="settings-panel" aria-labelledby="settings-info">
      <h2 id="settings-info">Identité de l’organisation</h2>
      {error&&<p role="alert" className="settings-error">{error}</p>}
      {editing?<form onSubmit={save}>
        <label htmlFor="org-name">Nom de l’organisation</label>
        <input id="org-name" value={name} onChange={e=>setName(e.target.value)} required minLength={2} maxLength={120} disabled={saving}/>
        <div className="settings-logo-row"><Logo url={preview??saved.logo} name={name} preview/><div><label htmlFor="org-logo">Modifier le logo</label><p>JPEG, PNG ou WebP · 2 Mo max · Carré recommandé</p><input id="org-logo" type="file" accept="image/jpeg,image/png,image/webp" disabled={saving} onChange={e=>{const next=e.target.files?.[0];if(!next)return;const message=validateLogoFile(next.type,next.size);if(message){setFile(null);setError(message);e.target.value='';return}setError('');setFile(next)}}/></div></div>
        <div className="settings-actions"><button type="button" onClick={cancel} disabled={saving}>Annuler</button><button type="submit" className="settings-primary" disabled={saving}>{saving?'Enregistrement…':'Enregistrer'}</button></div>
      </form>:<>
        <dl><div><dt>Nom de l’organisation</dt><dd>{saved.name||'Non renseigné'}</dd></div><div><dt>Logo</dt><dd>{saved.logo?'Logo renseigné':'Aucun logo renseigné'}</dd></div></dl>
        <button type="button" onClick={begin}>Modifier</button>
      </>}
    </section>
  </>
}
