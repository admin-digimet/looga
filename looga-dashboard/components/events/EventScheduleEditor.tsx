'use client'
import { validDay, type ScheduleData, type ScheduleDay } from '@looga/event-ui'
export default function EventScheduleEditor({data,onChange,date,time}:{data:ScheduleData;onChange:(d:ScheduleData)=>void;date:string;time:string}){
 const days=data.days||[],kind=data.kind||'single';
 const update=(key:keyof ScheduleData,value:string|boolean)=>onChange({...data,[key]:value});
 const edit=(i:number,patch:Partial<ScheduleDay>)=>onChange({...data,days:days.map((d,j)=>i===j?{...d,...patch}:d)});
 return <div className="space-y-4 rounded-xl border border-[#E4E1DC] bg-white p-4">
 <p className="font-bold">Calendrier avancé</p><p className="text-sm">Les journées et occurrences sont enregistrées avec l’événement.</p>
 <label className="form-control gap-1"><span>Type d’événement</span><select className="select select-bordered" value={kind} onChange={e=>onChange({...data,kind:e.target.value as ScheduleData['kind'],days:[]})}><option value="single">Unique</option><option value="multi">Plusieurs jours</option><option value="recurring">Récurrent</option></select></label>
 <div className="grid gap-3 sm:grid-cols-2"><label>Ouverture des portes<input type="time" className="input input-bordered w-full" value={data.doors||''} onChange={e=>update('doors',e.target.value)}/></label><label>Heure de fin<input type="time" className="input input-bordered w-full" value={data.end||''} onChange={e=>update('end',e.target.value)}/></label></div>
 <label className="flex gap-2"><input type="checkbox" checked={!!data.nextDay} onChange={e=>update('nextDay',e.target.checked)}/>Fin le lendemain (J+1)</label>
 {(data.doors||data.end)&&!validDay({date,start:time,doors:data.doors,end:data.end,nextDay:data.nextDay})&&<p role="alert" className="text-error text-sm">Vérifie les horaires : portes avant le début, fin après le début.</p>}
 {kind!=='single'&&<div className="space-y-3">{days.map((d,i)=><div key={i} className="border rounded-lg p-3 space-y-2"><p className="font-semibold">{kind==='multi'?'Journée':'Occurrence'} {i+2}</p><div className="grid gap-2 sm:grid-cols-2">{(['date','start','doors','end'] as const).map(k=><label key={k}>{({date:'Date',start:'Début',doors:'Portes',end:'Fin'})[k]}<input type={k==='date'?'date':'time'} className="input input-bordered w-full" value={d[k]||''} onChange={e=>edit(i,{[k]:e.target.value})}/></label>)}</div><label className="flex gap-2"><input type="checkbox" checked={!!d.nextDay} onChange={e=>edit(i,{nextDay:e.target.checked})}/>Fin J+1</label>{!validDay(d)&&<p className="text-error text-sm">Date ou horaires incomplets / invalides.</p>}<button type="button" className="btn btn-outline" onClick={()=>onChange({...data,days:days.filter((_,j)=>j!==i)})}>Retirer</button></div>)}<button type="button" className="btn btn-outline" disabled={days.length>=30} onClick={()=>onChange({...data,days:[...days,{date:'',start:''}]})}>+ Ajouter {kind==='multi'?'une journée':'une occurrence'}</button></div>}
 <button type="button" className="btn btn-ghost" onClick={()=>onChange({})}>Effacer le calendrier avancé</button>
 </div>
}
