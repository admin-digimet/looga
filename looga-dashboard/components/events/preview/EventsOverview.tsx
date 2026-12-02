'use client'
import { useState } from 'react'
import { SCENARIOS } from '@/lib/events/fixtures'
import { demoProvider } from '@/lib/events/demo-provider'
import type { EventScope } from '@/lib/events/list-overview'
import { filterList, EMPTY_FILTERS, type Filters } from '@/lib/events/list-filters'
import EventFilters from './EventFilters'
import { lifecycle, configurationProgress } from '@/lib/events/lifecycle'
import { eventMetrics } from '@/lib/events/metrics'
import type { Dataset, DemoEvent, ScenarioId, Lifecycle } from '@/lib/events/types'

const labels:Record<Lifecycle,string>={draft:'Brouillon',upcoming:'À venir',live:'En cours',past:'Passé',cancelled:'Annulé',unknown:'Date à vérifier'}
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(v:number)=>fmt.format(v)+' FCFA'
const date=(v:string|null)=>v?new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v)):'Date à définir'
function EventSummary({event,data,featured=false}:{event:DemoEvent;data:Dataset;featured?:boolean}){
 const state=lifecycle(event,data.asOf), m=eventMetrics(data,event.id)
 const percent=state==='live'?m.admissionRate:m.fill
 return <article className={featured?'ep-featured':'ep-event-row'}>
  <div className="ep-event-heading"><div className="ep-event-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.7"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18"/></svg></div><div className="ep-event-ident"><span className="ep-event-state">{labels[state]}</span><h3>{event.title}</h3><p>{date(event.startsAt)} · {event.location}</p></div></div>
  {state==='draft'?<p>Configuration : {configurationProgress(event)} / 4</p>:state==='cancelled'?<p>Historique conservé</p>:state==='unknown'?<p>Date de fin à vérifier</p>:<><div className="ep-event-metrics"><div><span>{state==='live'?'Entrées validées':'Places réservées'}</span><strong>{state==='live'?m.entered:m.reserved} / {state==='live'?m.reserved:m.capacity}</strong></div>{featured&&state!=='live'&&<div><span>Revenus nets estimés</span><strong>{money(m.net)}</strong></div>}</div>{percent!==null&&<><div className="ep-progress-label"><span>{state==='live'?'Taux d’entrée':'Remplissage'}</span><strong>{fmt.format(percent)} %</strong></div><div className="ep-progress" role="progressbar" aria-label={state==='live'?'Taux d’entrée':'Remplissage'} aria-valuenow={Math.min(100,Math.max(0,percent))}><span style={{width:Math.min(100,Math.max(0,percent))+'%'}}/></div></>}</>}
 </article>
}
export default function EventsOverview({initialScope='all'}:{initialScope?:EventScope}){
 const [scenario,setScenario]=useState<ScenarioId>('S05')
 const [scope,updateScope]=useState<EventScope>(initialScope)
 const [filters,setFilters]=useState<Filters>(EMPTY_FILTERS)
 const [page,setPage]=useState(1)
 const setScope=(value:EventScope)=>{updateScope(value);setPage(1)}
 const changeFilters=(value:Filters)=>{setFilters(value);setPage(1)}
 const [attempt,setAttempt]=useState(0)
 const result=demoProvider.load(scenario)
 const change=(v:ScenarioId)=>{setScenario(v);setScope('all');changeFilters(EMPTY_FILTERS);setAttempt(0)}
 const overview=result.kind==='ready'?filterList(result.data,scope,filters,page):null
 const tabs=[{id:'upcoming',label:'À venir'},{id:'draft',label:'Brouillons'},{id:'past',label:'Passés'}] as const
 return <>
  <div className="ep-demo-controls"><label htmlFor="ep-scenario">Scénario de démonstration</label><select id="ep-scenario" value={scenario} onChange={e=>change(e.target.value as ScenarioId)}>{SCENARIOS.map(s=><option key={s.id} value={s.id}>{s.id} — {s.label}</option>)}</select></div>
  <section className="ep-hero" aria-labelledby="events-preview-title"><p className="ep-brand-label">LOOGA PRO</p><h1 id="events-preview-title">Mes événements</h1><p className="ep-muted">Gère et suis tes événements.</p>
  {overview&&<><div className="ep-counts" aria-label="Filtrer par situation">{tabs.map(t=><button key={t.id} type="button" aria-pressed={scope===t.id} onClick={()=>setScope(scope===t.id?'all':t.id)}><strong>{overview.counts[t.id]}</strong><span>{t.label}</span></button>)}</div>{overview.counts.live>0&&<button className="ep-live" type="button" aria-pressed={scope==='live'} onClick={()=>setScope(scope==='live'?'all':'live')}>{overview.counts.live} {overview.counts.live===1?'événement en cours':'événements en cours'} <span aria-hidden="true">›</span></button>}</>}
  </section>
  {result.kind==='unavailable'?<section className="events-preview-panel" role="alert"><h2>Données indisponibles</h2><p>{result.message}</p><button className="ep-primary" onClick={()=>setAttempt(n=>n+1)}>Réessayer</button>{attempt>0&&<p>La panne simulée persiste.</p>}<button className="ep-secondary" onClick={()=>change('S05')}>Revenir au scénario actif</button></section>:overview&&<>
   <EventFilters filters={filters} onChange={changeFilters} categories={[...new Set(result.data.events.map(e=>e.category))]} matched={overview.matched}/>
   <div className="ep-list-heading"><div><h2>{scope==='all'?'Tous les événements':scope==='draft'?'Brouillons':scope==='past'?'Événements passés':scope==='upcoming'?'Événements à venir':scope==='live'?'Événements en cours':scope==='cancelled'?'Événements annulés':'Dates à vérifier'}</h2><p role="status">{overview.matched} {overview.matched===1?'événement':'événements'}</p></div><div className="ep-scope-actions">{scope!=='all'&&<button className="ep-secondary" onClick={()=>setScope('all')}>Voir tous</button>}{overview.counts.cancelled>0&&<button className="ep-secondary" aria-pressed={scope==='cancelled'} onClick={()=>setScope(scope==='cancelled'?'all':'cancelled')}>Annulés ({overview.counts.cancelled})</button>}{overview.counts.unknown>0&&<button className="ep-secondary" aria-pressed={scope==='unknown'} onClick={()=>setScope(scope==='unknown'?'all':'unknown')}>À vérifier ({overview.counts.unknown})</button>}</div></div>
   {overview.matched===0?<section className="events-preview-panel"><h2>{overview.total===0?'Aucun événement pour le moment':'Aucun événement trouvé'}</h2><p>{overview.total===0?'Tes événements apparaîtront ici.':'Modifie ta recherche ou tes filtres.'}</p>{overview.total>0&&<button className="ep-secondary" onClick={()=>{setScope('all');changeFilters(EMPTY_FILTERS)}}>Réinitialiser la recherche</button>}</section>:<div className="ep-hybrid" data-featured={Boolean(overview.priority)}>{overview.priority&&<section className="ep-priority"><h2>{lifecycle(overview.priority,result.data.asOf)==='live'?'Événement en cours':'Ton prochain événement'}</h2><EventSummary event={overview.priority} data={result.data} featured/></section>}{overview.others.length>0&&<section className="ep-other"><h2>{overview.priority?'Autres événements':'Liste des événements'}</h2><div className="ep-list">{overview.others.map(e=><EventSummary key={e.id} event={e} data={result.data}/>)}</div></section>}</div>}
   {overview.pageCount>1&&<nav className="ep-pagination" aria-label="Pagination des événements"><button className="ep-secondary" disabled={overview.page===1} onClick={()=>setPage(overview.page-1)}>Précédent</button><span>Page {overview.page} / {overview.pageCount}</span><button className="ep-secondary" disabled={overview.page===overview.pageCount} onClick={()=>setPage(overview.page+1)}>Suivant</button></nav>}
  </>}
 </>
}
