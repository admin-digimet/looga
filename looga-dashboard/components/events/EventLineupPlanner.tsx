'use client'

import { useState } from 'react'
import { validActivity, programConflict, type ArtistProfile, type ProgramActivity } from '@looga/event-ui'
import type { StudioArtist } from '../../../packages/event-studio'

type Artist = StudioArtist
type Activity = ProgramActivity

export default function EventLineupPlanner({ date, dates, initialArtists, initialActivities, onArtistsChange, onActivitiesChange }: { date: string; dates:string[]; initialArtists:Artist[]; initialActivities:Activity[]; onArtistsChange:(artists:Artist[])=>void; onActivitiesChange:(items:ProgramActivity[])=>void }) {
  const [artists, setArtists] = useState<Artist[]>(initialArtists)
  const [activities, setActivities] = useState<Activity[]>(initialActivities)
  const sorted = [...activities].sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start))
  function updateArtists(next: Artist[]) {
    setArtists(next)
    onArtistsChange(next)
  }
  function updateActivities(next: Activity[]) {
    setActivities(next)
    onActivitiesChange(next)
  }
  function editArtist(id: string, patch: Partial<Artist>) {
    updateArtists(artists.map(a => a.id === id ? { ...a, ...patch } : patch.headliner === true ? { ...a, headliner: false } : a))
  }
  function editActivity(id: string, patch: Partial<Activity>) {
    updateActivities(activities.map(a => a.id === id ? { ...a, ...patch } : a))
  }
  function removeArtist(id: string) {
    if(activities.some(a=>a.artistIds.includes(id))&&!window.confirm('Retirer ce profil et ses associations aux activités ?'))return
    const next = artists.filter(a => a.id !== id)
    const nextActivities = activities.map(a => ({...a,artistIds:a.artistIds.filter(v=>v!==id)}))
    setArtists(next)
    onArtistsChange(next)
    setActivities(nextActivities)
    onActivitiesChange(nextActivities)
  }
  function moveArtist(index: number, delta: number) {
    const next = [...artists]
    const target = index + delta
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    updateArtists(next)
  }
  function moveActivity(id:string,delta:number){
    const index=sorted.findIndex(a=>a.id===id),a=sorted[index],b=sorted[index+delta]
    if(!a||!b||a.date!==b.date||a.start!==b.start)return
    const next=[...activities],i=next.findIndex(x=>x.id===a.id),j=next.findIndex(x=>x.id===b.id)
    ;[next[i],next[j]]=[next[j],next[i]]
    updateActivities(next)
  }
  function clearPlanning() {
    if (!window.confirm('Retirer tous les artistes et activités ?')) return
    setArtists([])
    onArtistsChange([])
    setActivities([])
    onActivitiesChange([])
  }
  return <>
    <section id="studio-lineup" className="card bg-base-200 border border-base-300">
      <div className="card-body gap-4">
        <h2 className="font-heading font-bold text-lg">Artistes et intervenants</h2>
        <p className="text-sm text-[#57534E]">Facultatif · Prépare les profils et sélectionne au maximum une tête d’affiche.</p>
        {artists.length === 0 && <p className="text-sm text-[#78716C]">Aucun artiste ou intervenant ajouté.</p>}
        {artists.map((a, i) => <div key={a.id} className="rounded-xl border border-[#E4E1DC] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{a.name || 'Nouveau profil'} {a.headliner && ' · Tête d’affiche'}</span>
            <div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} aria-label="Monter le profil" onClick={() => moveArtist(i,-1)}>↑</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={i === artists.length-1} aria-label="Descendre le profil" onClick={() => moveArtist(i,1)}>↓</button>
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => removeArtist(a.id)}>Retirer</button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="form-control"><span className="label-text">Nom *</span><input className="input input-bordered w-full" maxLength={100} value={a.name} onChange={e => editArtist(a.id,{name:e.target.value})} /></label>
            <label className="form-control"><span className="label-text">Rôle *</span><input className="input input-bordered w-full" placeholder="DJ, artiste, intervenant..." value={a.role} onChange={e => editArtist(a.id,{role:e.target.value})} /></label>
            <label className="form-control md:col-span-2"><span className="label-text">Biographie</span><textarea className="textarea textarea-bordered w-full" maxLength={1000} value={a.bio} onChange={e => editArtist(a.id,{bio:e.target.value})} /></label>
            <label className="form-control md:col-span-2"><span className="label-text">Lien social</span><input type="text" className="input input-bordered w-full" placeholder="https://..." value={a.social} onChange={e => editArtist(a.id,{social:e.target.value})} /></label>
          </div>
          <label className="form-control"><span className="label-text">Type de profil</span><select className="select select-bordered" value={a.kind||'artist'} onChange={e=>editArtist(a.id,{kind:e.target.value as ArtistProfile['kind']})}><option value="artist">Artiste</option><option value="speaker">Intervenant</option></select></label>
          <label className="form-control"><span className="label-text">Portrait (JPEG, PNG, WebP · 2 Mo max)</span><input type="file" accept="image/jpeg,image/png,image/webp" className="file-input file-input-bordered w-full" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(!f.size||f.size>2*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type)){window.alert('Image non valide ou trop volumineuse.');return}const reader=new FileReader();reader.onload=()=>{if(typeof reader.result==='string')editArtist(a.id,{image:reader.result,portraitPath:undefined})};reader.readAsDataURL(f);e.target.value=''}}/></label>
          {a.image&&<div className="flex items-center gap-2"><img src={a.image} alt="" className="w-16 aspect-[3/4] object-cover rounded"/><button type="button" className="btn btn-outline" onClick={()=>editArtist(a.id,{image:undefined,portraitPath:undefined})}>Retirer le portrait</button></div>}
          <label className="flex items-center gap-2"><input type="checkbox" className="checkbox checkbox-primary" checked={a.headliner} onChange={e => editArtist(a.id,{headliner:e.target.checked})} /> Tête d’affiche</label>
          {(!a.name.trim()) && <p className="text-xs text-[#78716C]">Le nom est nécessaire pour compléter ce profil.</p>}
        </div>)}
        <button type="button" className="btn btn-outline btn-primary" disabled={artists.length>=30} onClick={() => updateArtists([...artists,{id:crypto.randomUUID(),name:'',role:'',bio:'',social:'',headliner:false,kind:'artist'}])}>+ Ajouter un profil</button>
      </div>
    </section>
    <section id="studio-program" className="card bg-base-200 border border-base-300">
      <div className="card-body gap-4">
        <h2 className="font-heading font-bold text-lg">Programmation</h2>
        <p className="text-sm text-[#57534E]">Facultatif · Programme trié par journée et heure.</p>
        {activities.length === 0 && <p className="text-sm text-[#78716C]">Aucune activité programmée.</p>}
        {sorted.map((a,i) => {
          const conflict = activities.some(b => programConflict(a,b))
          return <div key={a.id} className="rounded-xl border border-[#E4E1DC] p-4 flex flex-col gap-3">
            <div className="flex flex-wrap justify-between items-center gap-2"><span className="font-semibold">{a.name || 'Nouvelle activité'}</span><div className="flex gap-2">
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Monter l’activité à horaire égal" disabled={!sorted[i-1]||sorted[i-1].date!==a.date||sorted[i-1].start!==a.start} onClick={()=>moveActivity(a.id,-1)}>↑</button>
              <button type="button" className="btn btn-ghost btn-sm" aria-label="Descendre l’activité à horaire égal" disabled={!sorted[i+1]||sorted[i+1].date!==a.date||sorted[i+1].start!==a.start} onClick={()=>moveActivity(a.id,1)}>↓</button>
              <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => updateActivities(activities.filter(b => b.id !== a.id))}>Retirer</button></div></div>
            <label className="form-control"><span className="label-text">Nom *</span><input className="input input-bordered w-full" value={a.name} onChange={e => editActivity(a.id,{name:e.target.value})} /></label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="form-control"><span className="label-text">Début *</span><input type="time" className="input input-bordered w-full" value={a.start} onChange={e => editActivity(a.id,{start:e.target.value})} /></label>
              <label className="form-control"><span className="label-text">Fin (facultatif)</span><input type="time" className="input input-bordered w-full" value={a.end||""} onChange={e => editActivity(a.id,{end:e.target.value})} /></label>
              <label className="form-control"><span className="label-text">Scène / espace</span><input className="input input-bordered w-full" value={a.stage||""} onChange={e => editActivity(a.id,{stage:e.target.value})} /></label>
              <label className="form-control"><span className="label-text">Journée *</span><select className="select select-bordered" value={a.date} onChange={e=>editActivity(a.id,{date:e.target.value})}><option value="">Choisir</option>{[...new Set([date,...dates,a.date].filter(Boolean))].sort().map(d=><option key={d}>{d}</option>)}</select></label>
              <label className="flex gap-2 items-center"><input type="checkbox" checked={!!a.nextDay} onChange={e=>editActivity(a.id,{nextDay:e.target.checked})}/>Fin J+1</label>
              <label className="form-control"><span className="label-text">Type d’activité</span><input className="input input-bordered" value={a.type||''} onChange={e=>editActivity(a.id,{type:e.target.value})}/></label>
              <fieldset className="space-y-2"><legend>Artistes associés</legend>{artists.map(p=><label key={p.id} className="flex gap-2 items-center"><input type="checkbox" checked={a.artistIds.includes(p.id)} onChange={e=>editActivity(a.id,{artistIds:e.target.checked?[...a.artistIds,p.id]:a.artistIds.filter(id=>id!==p.id)})}/>{p.name||'Profil sans nom'}</label>)}</fieldset>
            </div>
            <label className="form-control"><span className="label-text">Description</span><textarea className="textarea textarea-bordered w-full" maxLength={500} value={a.description||""} onChange={e => editActivity(a.id,{description:e.target.value})} /></label>
            {!validActivity(a) && <p role="alert" className="text-sm text-error">Nom, journée et début requis ; la fin doit suivre le début.</p>}
            <label className="form-control"><span className="label-text">Simulation de modification</span><select className="select select-bordered" value={a.change||''} onChange={e=>editActivity(a.id,{change:(e.target.value||undefined) as Activity['change']})}><option value="">Aucune</option><option value="new">Nouveau</option><option value="time">Horaire modifié</option><option value="stage">Scène modifiée</option><option value="replacement">Remplacement</option><option value="cancelled">Annulé</option></select></label>{a.change&&a.change!=='new'&&<label className="form-control">Ancienne information<input className="input input-bordered" value={a.previous||''} onChange={e=>editActivity(a.id,{previous:e.target.value})}/></label>}
            {conflict && <p role="alert" className="text-sm text-error">Chevauchement sur une même scène ou pour un même artiste.</p>}
          </div>
        })}
        <button type="button" className="btn btn-outline btn-primary" onClick={() => updateActivities([...activities,{id:crypto.randomUUID(),name:'',date,start:'',end:'',stage:'',artistIds:[],description:''}])}>+ Ajouter une activité</button>
        {(artists.length > 0 || activities.length > 0) && <button type="button" className="btn btn-ghost text-error" onClick={clearPlanning}>Retirer le programme et les profils</button>}
      </div>
    </section>
  </>
}
