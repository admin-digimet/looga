'use client'
import { useEffect, useRef, useState } from 'react'
import type { StudioView } from '../../../packages/event-studio'
type Photo=StudioView['gallery'][number]

export default function EventGalleryEditor({photos,onChange,disabled}:{photos:Photo[];onChange:(p:Photo[])=>void;disabled?:boolean}) {
  const input=useRef<HTMLInputElement>(null), replace=useRef<string|null>(null)
  const urls=useRef(new Set<string>()), [error,setError]=useState('')
  useEffect(()=>()=>{for(const url of urls.current)URL.revokeObjectURL(url)},[])
  function release(p:Photo){if(p.src.startsWith('blob:')){URL.revokeObjectURL(p.src);urls.current.delete(p.src)}}
  function add(files:FileList|File[]) {
    const next=[...photos], errors:string[]=[]
    for(const f of Array.from(files)){
      if(!['image/jpeg','image/png','image/webp'].includes(f.type)||!f.size||f.size>5*1024*1024){errors.push('Format ou taille invalide (5 Mo maximum).');continue}
      const index=replace.current?next.findIndex(p=>p.id===replace.current):-1
      if(index<0&&next.length>=10){errors.push('Limite de 10 photos atteinte.');break}
      const src=URL.createObjectURL(f);urls.current.add(src)
      if(index>=0){release(next[index]);next[index]={id:next[index].id,caption:next[index].caption,year:next[index].year,src,file:f}}
      else next.push({id:crypto.randomUUID(),src,file:f})
      if(replace.current)break
    }
    replace.current=null;onChange(next);setError(errors.join(' '))
    if(input.current)input.current.value=''
  }
  function choose(id:string|null){replace.current=id;input.current?.click()}
  function move(from:number,to:number){if(to<0||to>=photos.length)return;const next=[...photos];const [p]=next.splice(from,1);next.splice(to,0,p);onChange(next)}
  function edit(id:string,patch:Partial<Photo>){onChange(photos.map(p=>p.id===id?{...p,...patch}:p))}
  return <div className="space-y-3 rounded-xl border border-[#E4E1DC] bg-white p-4">
    <h3 className="font-bold">Photos supplémentaires ({photos.length}/10)</h3>
    <p className="text-sm">JPEG, PNG ou WebP · 5 Mo maximum par photo. Les photos sont envoyées à l’enregistrement.</p>
    <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Sélectionner des photos supplémentaires" disabled={disabled}
      onChange={e=>{if(e.target.files)add(e.target.files)}}/>
    <div className="rounded-xl border-2 border-dashed p-4 text-center" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!disabled){replace.current=null;add(e.dataTransfer.files)}}}>
      <button type="button" className="btn btn-outline" disabled={disabled||photos.length>=10} onClick={()=>choose(null)}>Choisir des photos</button>
    </div>
    {error&&<p role="alert" className="text-error text-sm">{error}</p>}
    {photos.map((p,i)=><div key={p.id} className="border rounded-lg p-3 space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.src} alt={'Photo '+(i+1)} className="w-full aspect-[16/10] object-cover rounded"/>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn btn-outline btn-sm" disabled={disabled||i===0} onClick={()=>move(i,i-1)} aria-label="Monter la photo">↑</button>
        <button type="button" className="btn btn-outline btn-sm" disabled={disabled||i===photos.length-1} onClick={()=>move(i,i+1)} aria-label="Descendre la photo">↓</button>
        <button type="button" className="btn btn-outline btn-sm" disabled={disabled} onClick={()=>choose(p.id)}>Remplacer</button>
        <button type="button" className="btn btn-ghost btn-sm text-error" disabled={disabled} onClick={()=>{release(p);onChange(photos.filter(v=>v.id!==p.id))}}>Retirer</button>
      </div>
      <label className="form-control gap-1">Légende<input className="input input-bordered" maxLength={150} value={p.caption||''} disabled={disabled} onChange={e=>edit(p.id,{caption:e.target.value})}/></label>
      <label className="form-control gap-1">Année (facultatif)<input className="input input-bordered" inputMode="numeric" maxLength={4} value={p.year||''} disabled={disabled} onChange={e=>edit(p.id,{year:e.target.value.replace(/[^0-9]/g,'').slice(0,4)})}/></label>
    </div>)}
  </div>
}
