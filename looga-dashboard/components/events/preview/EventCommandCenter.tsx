'use client'
import {useEffect,useRef,useState} from 'react'
import type {Dataset,DemoEvent} from '@/lib/events/types'
import EventStatistics from './EventStatistics'
import EventTeam from './EventTeam'
import EventEntries from './EventEntries'
import EventTicketing from './EventTicketing'
import EventParticipants from './EventParticipants'
import {commandModel,spaces,stateLabels,type Space} from '@/lib/events/command-model'
const date=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v)):'Date à définir'
export default function EventCommandCenter({event,data,onBack,initialSpace}:{event:DemoEvent;data:Dataset;onBack:()=>void;initialSpace?:Space}){
 const [workingData,setWorkingData]=useState(data)
 const model=commandModel(workingData,event)
 const [space,setSpace]=useState<Space>(initialSpace??model.initialSpace)
 const [category,setCategory]=useState<string|null>(null)
 const heading=useRef<HTMLHeadingElement>(null)
 useEffect(()=>{heading.current?.focus()},[])
 return <section className="ep-command">
 <button type="button" className="ep-secondary ep-command-back" onClick={onBack}>← Retour à Mes événements</button>
 <header className="ep-hero"><p className="ep-brand-label">LOOGA PRO · COMMAND CENTER</p><span className="ep-command-state">{stateLabels[model.state]}</span><h1 ref={heading} tabIndex={-1}>{event.title}</h1><p className="ep-muted">{date(event.startsAt)} · {event.location}</p></header>
 {model.readOnly&&<p className="ep-command-warning" role="status">{model.state==='cancelled'?'Événement annulé. Historique conservé, consultation uniquement.':'Événement passé. Consultation du bilan et de l’historique.'}</p>}
 {model.state==='unknown'&&<p className="ep-command-warning">Dates à vérifier avant toute analyse temporelle.</p>}
 <nav className="ep-command-nav" aria-label="Espaces de l’événement">{spaces.map(s=><button key={s} type="button" aria-current={space===s?'page':undefined} onClick={()=>{setCategory(null);setSpace(s)}}>{s}</button>)}</nav>
 <section className="events-preview-panel" aria-labelledby="ep-command-space"><h2 id="ep-command-space">{space}</h2>
 {space==='Billetterie'?<EventTicketing data={workingData} event={event} onReservations={id=>{setCategory(id);setSpace('Participants')}}/>:space==='Participants'?<EventParticipants key={category??'all'} data={workingData} event={event} initialCategory={category} onBack={()=>{setCategory(null);setSpace('Billetterie')}}/>:space==='Entrées'?<EventEntries data={workingData} event={event} onChange={setWorkingData} onReset={()=>setWorkingData(d=>({...d,scans:data.scans}))}/>:space==='Équipe'?<EventTeam data={workingData} event={event} onChange={setWorkingData}/>:space==='Statistiques'?<EventStatistics data={workingData} event={event}/>:space==='Vue d’ensemble'?<><div className="ep-command-kpis">{model.items.map(item=><div key={item.label}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div><p>Indicateurs de démonstration · données locales au {date(data.asOf)}.</p></>:<p>Cet espace est identifié dans le Command Center. Son contenu détaillé sera intégré dans un prochain lot.</p>}
 </section></section>
}
