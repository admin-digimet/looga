'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { localParts, toEventTimestamp } from '../../../packages/event-time'

export type Occurrence = {
  id:string; starts_at:string; ends_at:string; capacity:number; state:'draft'|'open'|'closed'|'cancelled'
  version:string; typeIds:string[]
}
export type CapacityUsage = {global:{limit:number|null;used:number};daily:{day:string;limit:number|null;used:number}[]}
type Category = {id:string;name:string}
const labels = {draft:'Brouillon',open:'Prévue',closed:'Fermée',cancelled:'Annulée'}
function wall(value:string,zone:string) {
  const p=localParts(Date.parse(value),zone)
  return p?p.date+'T'+p.time.slice(0,5):''
}
function instant(value:string,zone:string) {
  const [d,t]=value.split('T')
  return d&&t?toEventTimestamp(d,t,zone):null
}
function Editor({eventId,zone,initial,categories,assigned,onSaved,onDiscard}:{eventId:string;zone:string;
  initial?:Occurrence;categories:Category[];assigned:Set<string>;onSaved:(o:Occurrence)=>void;onDiscard:()=>void}) {
  const [start,setStart]=useState(initial?wall(initial.starts_at,zone):'')
  const [end,setEnd]=useState(initial?wall(initial.ends_at,zone):'')
  const [capacity,setCapacity]=useState(initial?.capacity??1)
  const [state,setState]=useState<Occurrence['state']>(initial?.state??'draft')
  const [types,setTypes]=useState<string[]>(initial?.typeIds??[])
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  async function save() {
    if(busy)return
    const a=instant(start,zone),b=instant(end,zone)
    if(!a||!b||a>=b||!Number.isSafeInteger(capacity)||capacity<1){setError('Vérifie les horaires et la capacité.');return}
    setBusy(true);setError('')
    try {
      const {data,error}=await createClient().rpc('org10_save_occurrence',{p_event:eventId,p_id:initial?.id??null,
        p_version:initial?.version??null,p_start:a,p_end:b,p_capacity:capacity,p_state:state,p_types:types})
      if(error||!data)throw new Error('Enregistrement refusé. Vérifie les engagements et recharge si nécessaire.')
      onSaved({...data,typeIds:types} as Occurrence)
    } catch(e) {setError(e instanceof Error?e.message:'Enregistrement indisponible.')}
    finally {setBusy(false)}
  }
  return <div className="space-y-3 rounded-lg border border-base-300 p-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="form-control">Début ({zone})<input type="datetime-local" className="input input-bordered input-sm" value={start} onChange={e=>setStart(e.target.value)}/></label>
      <label className="form-control">Fin<input type="datetime-local" className="input input-bordered input-sm" value={end} onChange={e=>setEnd(e.target.value)}/></label>
      <label className="form-control">Capacité<input type="number" min={1} className="input input-bordered input-sm" value={capacity} onChange={e=>setCapacity(Number(e.target.value))}/></label>
      <label className="form-control">État<select aria-label="État de l’occurrence" className="select select-bordered select-sm" value={state} onChange={e=>setState(e.target.value as Occurrence['state'])}>
        {Object.entries(labels).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select></label>
    </div>
    <fieldset><legend>Catégories associées</legend>{categories.length===0&&<p className="text-sm">Enregistre d’abord une catégorie de type occurrence.</p>}
      {categories.map(t=><label key={t.id} className="flex items-center gap-2"><input type="checkbox" className="checkbox checkbox-sm"
        checked={types.includes(t.id)} disabled={assigned.has(t.id)&&!initial?.typeIds.includes(t.id)}
        onChange={e=>setTypes(v=>e.target.checked?[...v,t.id]:v.filter(id=>id!==t.id))}/>{t.name}</label>)}
    </fieldset>
    {error&&<p role="alert" className="text-error">{error}</p>}
    <div className="flex gap-2"><button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={()=>void save()}>Enregistrer l’occurrence</button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={onDiscard}>Fermer</button></div>
  </div>
}
export default function OccurrenceManager({eventId,zone,initial,categories}:{eventId:string;zone:string;initial:Occurrence[];categories:Category[]}) {
  const [rows,setRows]=useState(initial),[editing,setEditing]=useState<string|null>(null)
  const router=useRouter()
  const assigned=new Set(rows.flatMap(o=>o.typeIds))
  function saved(o:Occurrence) {
    setRows(prev=>[...prev.filter(x=>x.id!==o.id),o].sort((a,b)=>a.starts_at.localeCompare(b.starts_at)))
    setEditing(null);router.refresh()
  }
  return <section className="card space-y-3 border border-base-300 bg-base-100 p-4 my-4">
    <h2 className="text-lg font-semibold">Occurrences</h2>
    <p className="text-sm">Les ventes par occurrence restent fermées jusqu’au contrôle des droits par Scan.</p>
    {rows.map(o=><div key={o.id} className="space-y-2">
      <p>{wall(o.starts_at,zone).replace('T',' ')} · {labels[o.state]} · Capacité {o.capacity}</p>
      {editing===o.id?<Editor key={o.id+o.version} eventId={eventId} zone={zone} initial={o} categories={categories} assigned={assigned} onSaved={saved} onDiscard={()=>setEditing(null)}/>:
        <button type="button" className="btn btn-outline btn-sm" onClick={()=>setEditing(o.id)}>Modifier</button>}
    </div>)}
    {editing==='new'?<Editor eventId={eventId} zone={zone} categories={categories} assigned={assigned} onSaved={saved} onDiscard={()=>setEditing(null)}/>:
      <button type="button" className="btn btn-outline btn-sm self-start" onClick={()=>setEditing('new')}>Ajouter une occurrence</button>}
  </section>
}
