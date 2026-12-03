'use client'
import {useState,useId,useEffect,useRef,useTransition} from 'react'
import Link from 'next/link'
import {useRouter} from 'next/navigation'
import type {ReactNode,ComponentType} from 'react'
import type {LiveAlert} from './DashboardLiveHeader'
import type {DatedRevenue} from './RevenueChart'
import {eventDateLabel} from '@/lib/dashboard/revenue-date'
export function LivePeriod(){
 const [expanded,setExpanded]=useState(false),id=useId()
 return <section className="dash-period-filter" aria-label="Période d’analyse"><h2>Vue d’ensemble</h2><div className="dash-period-controls dash-period-segmented" role="group" aria-label="Choisir la période">{['7J','30J','90J','Année','Tout'].map(label=><button key={label} type="button" className="dash-period-button" disabled={label!=='Tout'} aria-pressed={label==='Tout'} title={label==='Tout'?'Historique complet':'Période indisponible'}>{label}</button>)}</div><div className="dash-period-caption"><p className="dash-muted">Depuis le début</p><button type="button" className="dash-period-info" aria-label="Informations sur la période" aria-controls={id} aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}><svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg></button></div><div id={id} hidden={!expanded} className="dash-period-details"><p>Les filtres par date et les comparaisons ne sont pas encore disponibles. Les chiffres présentés couvrent l’historique complet.</p></div></section>
}
function AdaptiveAmount({value}:{value:string}){
 const ref=useRef<HTMLSpanElement>(null)
 useEffect(()=>{
  const el=ref.current,box=el?.parentElement
  if(!el||!box)return
  const fit=()=>{el.style.removeProperty('font-size');if(!window.matchMedia('(max-width:767px)').matches)return;const base=parseFloat(getComputedStyle(el).fontSize);const unit=box.querySelector<HTMLElement>('.dash-kpi-unit');const gap=parseFloat(getComputedStyle(box).columnGap)||0;const available=box.clientWidth-(unit?unit.offsetWidth+gap:0);if(available>0&&el.scrollWidth>available)el.style.fontSize=Math.max(16,Math.floor(base*available/el.scrollWidth))+'px'}
  const observer=new ResizeObserver(fit);observer.observe(box);fit();document.fonts.ready.then(()=>{if(el.isConnected)fit()})
  return ()=>observer.disconnect()
 },[value])
 return <span ref={ref} className="dash-kpi-value dash-adaptive-amount">{value}</span>
}
export function LiveFinance({gross,children}:{gross:number|null;children:ReactNode}){
 const [metric,setMetric]=useState<'gross'|'net'>('gross'),[expanded,setExpanded]=useState(false),id=useId()
 return <section className="dash-panel dash-stack" data-tone="dark"><div className="dash-cockpit"><div className="dash-kpi-heading"><h2 className="dash-muted">Performance financière</h2><button type="button" className="dash-cockpit-info" aria-label="Détail des revenus" aria-expanded={expanded} aria-controls={id} onClick={()=>setExpanded(v=>!v)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg></button></div><div className="dash-kpi-group" aria-live="polite"><p className="dash-muted">{metric==='net'?'Revenus nets':'Chiffre d’affaires'}</p><div className="dash-money"><AdaptiveAmount value={metric==='net'||gross===null?'—':new Intl.NumberFormat('fr-FR',{maximumFractionDigits:20}).format(gross)}/>{metric==='gross'&&gross!==null&&<span className="dash-kpi-unit">FCFA</span>}</div><p className="dash-muted dash-kpi-caption">{metric==='net'?'Revenus nets indisponibles':'Billets valides et utilisés · hors frais acheteur'}</p></div><div className="dash-cockpit-toggle" role="group" aria-label="Indicateur financier"><button type="button" aria-pressed={metric==='net'} onClick={()=>setMetric('net')}>Revenus nets</button><button type="button" aria-pressed={metric==='gross'} onClick={()=>setMetric('gross')}>Chiffre d’affaires</button></div><div id={id} hidden={!expanded} className="dash-cockpit-details"><p>Les revenus nets et les comparaisons de périodes ne sont pas encore disponibles.</p></div>{children}</div></section>
}
export function LiveIcon({name}:{name:string}){
 const paths:Record<string,string>={'arrow-up-right':'M7 17 17 7 M7 7h10v10',wallet:'M3 6h18v14H3z M3 6l14-3v3 M16 12h5v4h-5z',calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18',ticket:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z',fill:'M12 3v9h9 M21 14a9 9 0 1 1-11-11 M14 3a9 9 0 0 1 7 7',create:'M12 5v14M5 12h14',edit:'m16 3 5 5-12 12-6 1 1-6z M13 6l5 5',team:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M16 11h6',valid:'m5 12 4 4L19 6',already_used:'M12 8v5 M12 16h.01 M12 3 2 21h20z',invalid:'M6 6l12 12M18 6 6 18'}
 return <svg className="dash-kpi-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]??paths.invalid}/></svg>
}
export function LiveActions({hasEvents}:{hasEvents:boolean}){
 const items=[{href:'/events/new',icon:'create',title:'Créer un événement',detail:'Prépare ton prochain événement'},...(hasEvents?[{href:'/events',icon:'edit',title:'Gérer mes événements',detail:'Consulte tes événements et ta billetterie'}]:[]),{href:'/team',icon:'team',title:'Mon équipe',detail:'Gère tes collaborateurs'},{href:'/payouts',icon:'wallet',title:'Reversements',detail:'Consulte tes demandes'}]
 return <section className="dash-panel dash-stack"><h2>Actions rapides</h2><div className="dash-context-list">{items.map(a=><Link prefetch={false} className="dash-context-row" data-primary={a.href==='/events/new'} key={a.href} href={a.href}><span className="dash-context-icon"><LiveIcon name={a.icon}/></span><span className="dash-context-copy"><strong>{a.title}</strong><span className="dash-muted">{a.detail}</span></span><span className="dash-context-chevron" aria-hidden="true">›</span></Link>)}</div></section>
}

export function LiveAlerts({alerts,coverageComplete}:{alerts:LiveAlert[];coverageComplete:boolean}){
 if(!alerts.length&&coverageComplete)return null
 return <section className="dash-panel dash-stack" aria-label="Alertes contextuelles"><div className="dash-alert-heading"><h2>Alertes à traiter</h2>{alerts.length>0&&<span className="dash-alert-total">{alerts.length} alerte{alerts.length>1?"s":""}</span>}</div><div className="dash-alert-list dash-alert-preview">{[...alerts].sort((a,b)=>Number(b.priority==="warning")-Number(a.priority==="warning")).map(a=><article key={a.id} className="dash-alert-item" data-priority={a.priority}><span className="dash-alert-level">{a.priority==='warning'?'Attention':'Suggestion'}</span><strong>{a.title}</strong><p>{a.detail}</p><Link prefetch={false} href={a.href} className="dash-button" data-variant="ghost">{a.action}</Link></article>)}</div>{alerts.length>0&&<button type="button" className="dash-button dash-alert-see-all" data-variant="secondary" onClick={()=>document.getElementById("dash-notifications-trigger")?.click()}>Voir toutes les alertes ({alerts.length})</button>}{!coverageComplete&&<DashboardRetry message="Certaines données de billetterie sont indisponibles."/>}</section>
}
type ScanRow={id:string;status:string;title:string;scannedAt:string}
const abidjan='Africa/Abidjan'
const activityDayKeyFormat=new Intl.DateTimeFormat('en-CA',{timeZone:abidjan,year:'numeric',month:'2-digit',day:'2-digit'})
const activityDateFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:abidjan,day:'numeric',month:'long',year:'numeric'})
const activityTimeFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:abidjan,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
const refreshTimeFormat=new Intl.DateTimeFormat('fr-FR',{timeZone:abidjan,day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'})
const dayKey=(d:Date)=>Number.isFinite(d.getTime())?activityDayKeyFormat.format(d):'invalid'
function activityDay(date:Date,asOf:Date){
 if(!Number.isFinite(date.getTime()))return 'Date indisponible'
 if(dayKey(date)===dayKey(asOf))return 'Aujourd’hui'
 if(dayKey(date)===dayKey(new Date(asOf.getTime()-86400000)))return 'Hier'
 return activityDateFormat.format(date)
}
export function LiveActivity({rows,unavailable,asOf}:{rows:ScanRow[];unavailable:boolean;asOf:string}){
 const [filter,setFilter]=useState<'all'|'events'>('all'),[expanded,setExpanded]=useState(false)
 const filters=[{id:'all',label:'Tout'},{id:'sales',label:'Ventes'},{id:'events',label:'Événements'},{id:'finance',label:'Finances'},{id:'team',label:'Équipe'}] as const
 const groups=new Map<string,{label:string;rows:ScanRow[]}>()
 for(const s of rows.slice(0,expanded?rows.length:5)){
  const date=new Date(s.scannedAt),key=dayKey(date)
  const group=groups.get(key)??{label:activityDay(date,new Date(asOf)),rows:[]}
  group.rows.push(s);groups.set(key,group)
 }
 return <section className="dash-panel dash-stack"><div className="dash-upcoming-heading dash-section-heading"><h2>Activité récente</h2>{rows.length>5&&!unavailable&&<button type="button" className="dash-button" data-variant="ghost" aria-expanded={expanded} onClick={()=>setExpanded(x=>!x)}>{expanded?'Voir moins':'Voir tout'}</button>}</div><div className="dash-period-controls dash-activity-filters" role="group" aria-label="Catégorie d’activité">{filters.map(f=><button key={f.id} type="button" className="dash-period-button" disabled={f.id!=='all'&&f.id!=='events'} aria-pressed={filter===f.id} onClick={()=>{if(f.id==='all'||f.id==='events')setFilter(f.id)}}>{f.label}</button>)}</div><p className="dash-muted dash-kpi-caption">{filter==='events'?'Contrôles de billets des événements':'Derniers contrôles de billets'} · Heure d’Abidjan</p>{unavailable?<DashboardRetry message="Activité indisponible."/>:rows.length===0?<p className="dash-chart-space">Aucun scan enregistré.</p>:<div className="dash-activity-list">{[...groups].map(([key,group])=><section className="dash-activity-day" key={key}><h3 className="dash-activity-day-label">{group.label}</h3>{group.rows.map(s=><div className="dash-activity-row" key={s.id}><span className="dash-activity-icon" data-scan-status={s.status}><LiveIcon name={s.status}/></span><div className="dash-activity-copy"><strong>{s.status==='valid'?'Entrée validée':s.status==='already_used'?'Billet déjà utilisé':'Contrôle invalide'}</strong><span className="dash-muted">{s.title}</span></div><time className="dash-activity-time" dateTime={s.scannedAt}>{Number.isFinite(new Date(s.scannedAt).getTime())?activityTimeFormat.format(new Date(s.scannedAt)):'—'}</time></div>)}</section>)}</div>}{expanded&&rows.length>=8&&!unavailable&&<p className="dash-muted dash-kpi-caption">Les 8 derniers contrôles disponibles sont affichés.</p>}<p className="dash-muted dash-kpi-caption">Les autres catégories d’activité ne sont pas encore disponibles.</p></section>
}
// Keep the table usable immediately; fetch the chart library only near its viewport.
function DeferredRevenueChart({data}:{data:DatedRevenue[]}){
 const anchor=useRef<HTMLDivElement>(null)
 const [requested,setRequested]=useState(false)
 const [attempt,setAttempt]=useState(0)
 const [failed,setFailed]=useState(false)
 const [Chart,setChart]=useState<ComponentType<{data:DatedRevenue[]}>|null>(null)
 useEffect(()=>{
  if(requested)return
  const node=anchor.current
  if(!node||typeof IntersectionObserver==='undefined'){setRequested(true);return}
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setRequested(true);observer.disconnect()}},{rootMargin:'160px'})
  observer.observe(node)
  return ()=>observer.disconnect()
 },[requested])
 useEffect(()=>{
  if(!requested||Chart)return
  let active=true
  import('./RevenueChart').then(module=>{if(active)setChart(()=>module.default)}).catch(()=>{if(active)setFailed(true)})
  return ()=>{active=false}
 },[requested,attempt,Chart])
 return <div ref={anchor} className="dash-deferred-chart" data-chart-state={Chart?'ready':failed?'failed':requested?'loading':'deferred'} style={{minHeight:220,minWidth:0}}>
  {Chart?<Chart data={data}/>:<div className="dash-chart-placeholder" style={{height:220,display:'grid',placeItems:'center',textAlign:'center'}} role="status">{failed?<div><p>Graphique indisponible. Les valeurs détaillées restent accessibles.</p><button type="button" className="dash-button" onClick={()=>{setFailed(false);setAttempt(a=>a+1)}}>Réessayer le graphique</button></div>:<span className="dash-muted">{requested?'Chargement du graphique…':'Graphique disponible au défilement'}</span>}</div>}
 </div>
}

export function LiveChart({rows,unavailable}:{rows:DatedRevenue[];unavailable:boolean}){
 const [view,setView]=useState<'events'|'time'>('events')
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:20})
 return <section className="dash-panel dash-stack"><h2>Performance des ventes</h2><div className="dash-period-controls dash-chart-segmented" role="group" aria-label="Indicateur du graphique"><button className="dash-period-button" disabled>Net</button><button className="dash-period-button" type="button" aria-pressed="true">Brut</button><button className="dash-period-button" disabled>Billets</button></div><div className="dash-period-controls" role="group" aria-label="Présentation du graphique"><button className="dash-period-button" type="button" aria-pressed={view==='events'} onClick={()=>setView('events')}>Par événement</button><button className="dash-period-button" type="button" aria-pressed={view==='time'} onClick={()=>setView('time')}>Dans le temps</button></div>{view==='events'?<><p className="dash-muted dash-kpi-caption">Chiffre d’affaires par événement · les six meilleures ventes</p>{rows.length&&!unavailable?<DeferredRevenueChart data={rows}/>:<div className="dash-chart-space" role="status"><p className="dash-muted">{unavailable?'Données de ventes indisponibles.':'Aucune vente payante enregistrée.'}</p></div>}{unavailable&&<DashboardRetry message="Impossible de charger les ventes."/>}<div className="dash-chart-legend"><span><i/> Chiffre d’affaires</span></div><details className="dash-chart-details"><summary>Voir les valeurs détaillées</summary><div className="dash-chart-table">{unavailable?<p>Données indisponibles.</p>:rows.length?<><table className="dash-chart-desktop-table"><thead><tr><th>Événement</th><th>Chiffre d’affaires</th><th>Billets</th></tr></thead><tbody>{rows.map(r=><tr key={r.event_id}><td><strong>{r.title}</strong><span className="dash-chart-event-date">{eventDateLabel(r.event_date)}</span></td><td>{fmt.format(r.revenue)} FCFA</td><td>{fmt.format(r.tickets_sold)}</td></tr>)}</tbody></table><ul className="dash-chart-mobile-list" aria-label="Valeurs détaillées par événement">{rows.map(r=><li key={r.event_id}><span className="dash-chart-list-icon"><LiveIcon name="fill"/></span><span className="dash-chart-list-name"><strong>{r.title}</strong><span className="dash-muted">{eventDateLabel(r.event_date)} · {fmt.format(r.tickets_sold)} billets</span></span><strong className="dash-chart-list-money">{fmt.format(r.revenue)} FCFA</strong></li>)}</ul></>:<p>Aucune vente payante enregistrée.</p>}</div></details></>:<><label className="dash-chart-toggle"><input type="checkbox" disabled/> Comparer à la période précédente</label><p className="dash-muted dash-kpi-caption">Évolution des ventes · chiffre d’affaires</p><div className="dash-chart-space" role="status"><p className="dash-muted">Historique temporel indisponible.</p></div><div className="dash-chart-legend"><span><i/> Période actuelle</span><span><i className="dash-chart-previous"/> Période précédente</span></div><details className="dash-chart-details"><summary>Voir les valeurs détaillées</summary><p className="dash-muted">Les données par date ne sont pas encore disponibles.</p></details></>}</section>
}

/** Refresh the server snapshot without replacing the mounted dashboard while pending. */
export function DashboardRefresh({asOf,complete}:{asOf:string;complete:boolean}){
 const router=useRouter()
 const [pending,startTransition]=useTransition()
 const [lastGood,setLastGood]=useState<string|null>(complete?asOf:null)
 useEffect(()=>{if(complete)setLastGood(asOf)},[asOf,complete])
 const refresh=()=>{if(!pending)startTransition(()=>router.refresh())}
 return <div className="dash-refresh-bar"><div role="status" aria-live="polite"><p>{pending?'Actualisation en cours…':complete?'Données actualisées':'Actualisation partielle'}</p><p className="dash-muted">{lastGood?<>Dernière actualisation complète : <time dateTime={lastGood}>{refreshTimeFormat.format(new Date(lastGood))}</time></>:'Aucune actualisation complète disponible'}</p></div><button type="button" className="dash-button dash-refresh-button" data-variant="secondary" disabled={pending} onClick={refresh}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7v5h-5M4 17v-5h5M5.5 8a7 7 0 0 1 11.8-3L20 9M4 15l2.7 4A7 7 0 0 0 18.5 16"/></svg>{pending?'Actualisation…':'Actualiser'}</button></div>
}
export function DashboardRetry({message}:{message:string}){
 const router=useRouter(),[pending,startTransition]=useTransition()
 return <div className="dash-local-error" role="alert"><p>{message}</p><button type="button" className="dash-button" data-variant="secondary" disabled={pending} onClick={()=>startTransition(()=>router.refresh())}>{pending?'Chargement…':'Réessayer'}</button></div>
}
