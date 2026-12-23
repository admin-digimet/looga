'use client'

import { localParts, toEventTimestamp } from '../../../packages/event-time'
import { accessSupported, type TicketConfig, type TicketCapacity } from '../../../packages/event-ticketing'
import { useState } from 'react'
import type { CapacityUsage } from './OccurrenceManager'

const suggestions = ['Parking', 'Accès backstage', 'Accueil dédié', 'Place assise', 'Cadeau']
const styles = [['standard','Standard'],['early','Early Bird'],['vip','VIP'],['free','Gratuit'],['custom','Personnalisé']] as const
const accesses = [['classic','Classique'],['day','Journalier'],['custom','Pass personnalisé'],['full','Pass intégral'],['occurrence','Occurrence']] as const
function wallValue(value: string | null, zone: string) {
  if (!value) return ''
  const p = localParts(Date.parse(value), zone)
  return p ? p.date+'T'+p.time.slice(0,5) : ''
}
function instant(value: string, zone: string) {
  if (!value) return null
  const [day,time] = value.split('T')
  return toEventTimestamp(day,time,zone)
}
export function TicketConfigEditor({ value:c, onChange, zone, firstDay, rightsLocked }: {
  value: TicketConfig; onChange: (c: TicketConfig) => void; zone: string; firstDay: string; rightsLocked: boolean
}) {
  const update = (patch: Partial<TicketConfig>) => onChange({...c,...patch})
  const move = (index: number, delta: number) => {
    const next=[...c.benefits], target=index+delta
    if (target<0 || target>=next.length) return
    ;[next[index],next[target]]=[next[target],next[index]]
    update({benefits:next})
  }
  return <div className="mt-4 space-y-4 border-t border-base-300 pt-4">
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="form-control"><span className="label-text">Style</span>
        <select className="select select-bordered select-sm" value={c.style}
          onChange={e=>update({style:e.target.value as TicketConfig['style']})}>
          {styles.map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className="form-control"><span className="label-text">Limite par commande</span>
        <input className="input input-bordered input-sm" type="number" min={1} max={100} step={1} value={c.purchaseLimit}
          onChange={e=>update({purchaseLimit:Number(e.target.value)})}/>
      </label>
      <label className="form-control"><span className="label-text">Ouverture des ventes</span>
        <input className="input input-bordered input-sm" type="datetime-local" value={wallValue(c.saleStart,zone)}
          onChange={e=>update({saleStart:instant(e.target.value,zone)})}/>
      </label>
      <label className="form-control"><span className="label-text">Clôture des ventes</span>
        <input className="input input-bordered input-sm" type="datetime-local" value={wallValue(c.saleEnd,zone)}
          onChange={e=>update({saleEnd:instant(e.target.value,zone)})}/>
      </label>
      <label className="form-control"><span className="label-text">Type d’accès</span>
        <select className="select select-bordered select-sm" disabled={rightsLocked} value={c.access}
          onChange={e=>{const access=e.target.value as TicketConfig['access'];update({access,days:access==='day'?[firstDay||'']:access==='custom'?[firstDay||'','']:[]})}}>
          {accesses.map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <label className="form-control"><span className="label-text">Entrées</span>
        <select className="select select-bordered select-sm" disabled={rightsLocked} value={c.entry}
          onChange={e=>update({entry:e.target.value as TicketConfig['entry']})}>
          <option value="single">Une entrée</option><option value="multiple">Sorties et retours</option>
        </select>
      </label>
    </div>
    {!accessSupported(c) && <p className="text-xs text-warning">Accès enregistré en préparation. Vente fermée jusqu’au contrôle de ces droits par Scan.</p>}
    {(c.access==='day'||c.access==='custom') && <div className="space-y-2">
      {c.days.map((day,i)=><div key={i} className="flex gap-2">
        <input type="date" className="input input-bordered input-sm" disabled={rightsLocked} value={day}
          onChange={e=>update({days:c.days.map((d,j)=>j===i?e.target.value:d)})}/>
        {c.access==='custom' && <button type="button" disabled={rightsLocked||c.days.length<=2} className="btn btn-ghost btn-sm"
          onClick={()=>update({days:c.days.filter((_,j)=>j!==i)})}>Retirer</button>}
      </div>)}
      {c.access==='custom' && <button type="button" disabled={rightsLocked} className="btn btn-outline btn-sm"
        onClick={()=>update({days:[...c.days,'']})}>Ajouter une journée</button>}
    </div>}
    <label className="form-control"><span className="label-text">Conditions spécifiques</span>
      <textarea className="textarea textarea-bordered" maxLength={1000} disabled={rightsLocked} value={c.conditions} onChange={e=>update({conditions:e.target.value})}/>
    </label>
    <div className="space-y-2">
      <p className="label-text">Avantages · {c.benefits.length}/10</p>
      {c.benefits.map((benefit,i)=><div key={i} className="flex flex-wrap gap-1">
        <input aria-label={'Avantage '+(i+1)} className="input input-bordered input-sm min-w-0 flex-1" maxLength={100} disabled={rightsLocked}
          value={benefit} onChange={e=>update({benefits:c.benefits.map((b,j)=>j===i?e.target.value:b)})}/>
        <button type="button" className="btn btn-ghost btn-sm" disabled={rightsLocked||i===0} onClick={()=>move(i,-1)} aria-label="Monter">↑</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={rightsLocked||i===c.benefits.length-1} onClick={()=>move(i,1)} aria-label="Descendre">↓</button>
        <button type="button" className="btn btn-ghost btn-sm" disabled={rightsLocked} onClick={()=>update({benefits:c.benefits.filter((_,j)=>j!==i)})}>Retirer</button>
      </div>)}
      <button type="button" className="btn btn-outline btn-sm" disabled={rightsLocked||c.benefits.length>=10}
        onClick={()=>update({benefits:[...c.benefits,'']})}>Ajouter un avantage</button>
      <div className="flex flex-wrap gap-1">{suggestions.map(b=><button key={b} type="button" className="btn btn-ghost btn-xs"
        disabled={rightsLocked||c.benefits.length>=10||c.benefits.includes(b)} onClick={()=>update({benefits:[...c.benefits,b]})}>+ {b}</button>)}</div>
    </div>
    {rightsLocked&&<p className="text-xs text-[#57534E]">Les droits et avantages déjà attribués sont conservés. Crée une catégorie pour de nouveaux droits.</p>}
    <label className="flex items-center gap-2"><input type="checkbox" className="checkbox checkbox-sm" checked={c.suspended}
      onChange={e=>update({suspended:e.target.checked})}/> Suspendre la vente</label>
  </div>
}

export function CapacityEditor({value,onChange,usage}: {value:TicketCapacity;onChange:(c:TicketCapacity)=>void;usage?:CapacityUsage|null}) {
  const [newDay,setNewDay]=useState('')
  return <div className="space-y-3 rounded-lg border border-base-300 p-3">
    <h3 className="font-semibold">Capacités et limites</h3>
    {usage&&<div className="space-y-1 text-sm"><p>Engagements globaux · {usage.global.used}</p>
      {usage.daily.map(d=><p key={d.day}>{d.day} · {d.used} engagés{d.limit===null?'':` / ${d.limit}`}</p>)}</div>}
    {usage===null&&<p role="alert" className="text-sm">Capacités engagées indisponibles.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="form-control"><span className="label-text">Capacité globale</span>
        <input className="input input-bordered input-sm" type="number" min={1} max={999999999} placeholder="Sans plafond"
          value={value.global??''} onChange={e=>onChange({...value,global:e.target.value===''?null:Number(e.target.value)})}/>
      </label>
      <label className="form-control"><span className="label-text">Maximum par commande</span>
        <input className="input input-bordered input-sm" type="number" min={1} max={100} value={value.purchaseLimit}
          onChange={e=>onChange({...value,purchaseLimit:Number(e.target.value)})}/>
      </label>
    </div>
    {Object.entries(value.daily).sort().map(([day,cap])=><div key={day} className="flex items-center gap-2">
      <span>{day}</span><input aria-label={'Capacité '+day} className="input input-bordered input-sm" type="number" min={1}
        value={cap} onChange={e=>onChange({...value,daily:{...value.daily,[day]:Number(e.target.value)}})}/>
      <button type="button" className="btn btn-ghost btn-sm" onClick={()=>{const daily={...value.daily};delete daily[day];onChange({...value,daily})}}>Retirer</button>
    </div>)}
    <div className="flex gap-2"><input type="date" className="input input-bordered input-sm" value={newDay} onChange={e=>setNewDay(e.target.value)}/>
      <button type="button" className="btn btn-outline btn-sm" disabled={!newDay||newDay in value.daily}
        onClick={()=>{onChange({...value,daily:{...value.daily,[newDay]:1}});setNewDay('')}}>Ajouter une journée</button></div>
  </div>
}
