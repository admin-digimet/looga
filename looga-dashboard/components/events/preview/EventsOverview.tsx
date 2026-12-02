'use client'
import { useState, useEffect, useRef } from 'react'
import { SCENARIOS } from '@/lib/events/fixtures'
import { demoProvider } from '@/lib/events/demo-provider'
import type { EventScope } from '@/lib/events/list-overview'
import { filterList, EMPTY_FILTERS, type Filters } from '@/lib/events/list-filters'
import EventFilters from './EventFilters'
import { lifecycle } from '@/lib/events/lifecycle'
import type { ScenarioId } from '@/lib/events/types'
import EventCard from './EventCard'
import type {Space} from '@/lib/events/command-model'
import EventCommandCenter from './EventCommandCenter'

export default function EventsOverview({initialScope='all'}:{initialScope?:EventScope}){
 const [selected,setSelected]=useState<{id:string;space?:Space}|null>(null)
 const listHeading=useRef<HTMLHeadingElement>(null)
 const returnFocus=useRef(false)
 useEffect(()=>{if(!selected&&returnFocus.current){listHeading.current?.focus();returnFocus.current=false}},[selected])
 const [scenario,setScenario]=useState<ScenarioId>('S05')
 const [scope,updateScope]=useState<EventScope>(initialScope)
 const [filters,setFilters]=useState<Filters>(EMPTY_FILTERS)
 const [page,setPage]=useState(1)
 const setScope=(value:EventScope)=>{updateScope(value);setPage(1)}
 const changeFilters=(value:Filters)=>{setFilters(value);setPage(1)}
 const [attempt,setAttempt]=useState(0)
 const [createNotice,setCreateNotice]=useState(false)
 const result=demoProvider.load(scenario)
 const change=(v:ScenarioId)=>{setScenario(v);setScope('all');changeFilters(EMPTY_FILTERS);setAttempt(0);setCreateNotice(false)}
 const overview=result.kind==='ready'?filterList(result.data,scope,filters,page):null
 const selectedEvent=result.kind==='ready'?result.data.events.find(e=>e.id===selected?.id):undefined
 if(selectedEvent&&result.kind==='ready')return <EventCommandCenter key={selectedEvent.id} event={selectedEvent} data={result.data} initialSpace={selected?.space} onBack={()=>{returnFocus.current=true;setSelected(null)}}/>
 const tabs=[{id:'upcoming',label:'À venir'},{id:'draft',label:'Brouillons'},{id:'past',label:'Passés'}] as const
 return <>
  <div className="ep-demo-controls"><label htmlFor="ep-scenario">Scénario de démonstration</label><select id="ep-scenario" value={scenario} onChange={e=>change(e.target.value as ScenarioId)}>{SCENARIOS.map(s=><option key={s.id} value={s.id}>{s.id} — {s.label}</option>)}</select></div>
  <section className="ep-hero ep-list-hero" aria-labelledby="events-preview-title"><div className="ep-list-hero-copy"><p className="ep-brand-label">LOOGA PRO</p><h1 id="events-preview-title" ref={listHeading} tabIndex={-1}>Mes événements</h1><p className="ep-muted">Gère et suis tes événements.</p></div><button type="button" className="ep-primary ep-create" aria-expanded={createNotice} onClick={()=>setCreateNotice(v=>!v)}>+ Créer un événement</button>{createNotice&&<p className="ep-create-notice" role="status">Création en démonstration : le parcours réel sera intégré ultérieurement.</p>}</section>
  {overview&&<><div className="ep-counts ep-list-counts" aria-label="Filtrer par situation">{tabs.map(t=><button key={t.id} type="button" aria-pressed={scope===t.id} onClick={()=>setScope(scope===t.id?'all':t.id)}><span className="ep-count-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{t.id==='draft'?<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h6"/></>:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>{t.id==='past'&&<path d="m8 15 3 3 5-5"/>}</>}</svg></span><span className="ep-count-copy"><strong>{overview.counts[t.id]}</strong><span>{t.label}</span></span></button>)}</div>{overview.counts.live>0&&<button className="ep-live" type="button" aria-pressed={scope==='live'} onClick={()=>setScope(scope==='live'?'all':'live')}>{overview.counts.live} {overview.counts.live===1?'événement en cours':'événements en cours'} <span aria-hidden="true">›</span></button>}</>}
  {result.kind==='unavailable'?<section className="events-preview-panel" role="alert"><h2>Données indisponibles</h2><p>{result.message}</p><button className="ep-primary" onClick={()=>setAttempt(n=>n+1)}>Réessayer</button>{attempt>0&&<p>La panne simulée persiste.</p>}<button className="ep-secondary" onClick={()=>change('S05')}>Revenir au scénario actif</button></section>:overview&&<>
   <EventFilters filters={filters} onChange={changeFilters} categories={[...new Set(result.data.events.map(e=>e.category))]} matched={overview.matched}/>
   <div className="ep-list-heading"><div><h2>{scope==='all'?'Tous les événements':scope==='draft'?'Brouillons':scope==='past'?'Événements passés':scope==='upcoming'?'Événements à venir':scope==='live'?'Événements en cours':scope==='cancelled'?'Événements annulés':'Dates à vérifier'}</h2><p role="status">{overview.matched} {overview.matched===1?'événement':'événements'}</p></div><div className="ep-scope-actions">{scope!=='all'&&<button className="ep-secondary" onClick={()=>setScope('all')}>Voir tous</button>}{overview.counts.cancelled>0&&<button className="ep-secondary" aria-pressed={scope==='cancelled'} onClick={()=>setScope(scope==='cancelled'?'all':'cancelled')}>Annulés ({overview.counts.cancelled})</button>}{overview.counts.unknown>0&&<button className="ep-secondary" aria-pressed={scope==='unknown'} onClick={()=>setScope(scope==='unknown'?'all':'unknown')}>À vérifier ({overview.counts.unknown})</button>}</div></div>
   {overview.matched===0?<section className="events-preview-panel"><h2>{overview.total===0?'Aucun événement pour le moment':'Aucun événement trouvé'}</h2><p>{overview.total===0?'Tes événements apparaîtront ici.':'Modifie ta recherche ou tes filtres.'}</p>{overview.total>0&&<button className="ep-secondary" onClick={()=>{setScope('all');changeFilters(EMPTY_FILTERS)}}>Réinitialiser la recherche</button>}</section>:<div className="ep-hybrid" data-featured={Boolean(overview.priority)}>{overview.priority&&<section className="ep-priority"><h2>{lifecycle(overview.priority,result.data.asOf)==='live'?'Événement en cours':'Ton prochain événement'}</h2><EventCard key={scenario+overview.priority.id} event={overview.priority} data={result.data} onOpen={space=>setSelected({id:overview.priority!.id,space})} featured/></section>}{overview.others.length>0&&<section className="ep-other"><div className="ep-other-heading"><h2>{overview.priority?'Autres événements':'Liste des événements'}</h2><span>{overview.others.length} {overview.others.length===1?'événement':'événements'}</span></div><div className="ep-list">{overview.others.map(e=><EventCard key={scenario+e.id} event={e} data={result.data} onOpen={space=>setSelected({id:e.id,space})}/>)}</div></section>}</div>}
   {overview.pageCount>1&&<nav className="ep-pagination" aria-label="Pagination des événements"><button className="ep-secondary" disabled={overview.page===1} onClick={()=>setPage(overview.page-1)}>Précédent</button><span>Page {overview.page} / {overview.pageCount}</span><button className="ep-secondary" disabled={overview.page===overview.pageCount} onClick={()=>setPage(overview.page+1)}>Suivant</button></nav>}
  </>}
 </>
}
