import type {Dataset,DemoEvent,Lifecycle} from '@/lib/events/types'
import type {Space} from '@/lib/events/command-model'
import EventActions from './EventActions'
import {cardModel} from '@/lib/events/card-model'
const labels:Record<Lifecycle,string>={draft:'Brouillon',upcoming:'À venir',live:'En cours',past:'Passé',cancelled:'Annulé',unknown:'Date à vérifier'}
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const date=(v:string|null)=>v&&Number.isFinite(Date.parse(v))?new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(v)):'Date à définir'
function Visual({kind}:{kind:string}){
 if(kind==='none')return <div className="ep-art ep-art-empty" aria-hidden="true"><svg viewBox="0 0 48 48" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="2"><rect x="8" y="7" width="32" height="34" rx="5"/><path d="M15 16h18M15 24h18M15 32h10"/></svg></div>
 return <svg className={'ep-art ep-art-'+kind} viewBox="0 0 320 112" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <rect width="320" height="112" fill={kind==='club'?'#261340':kind==='food'?'#234437':'#291813'}/>
 {kind==='food'?<><circle cx="160" cy="56" r="67" fill="#D3A66B" opacity=".6"/><circle cx="160" cy="56" r="41" fill="#F4E9D4"/><circle cx="160" cy="56" r="27" fill="#BB6938"/><path d="M130 49Q160 13 187 63Q148 89 130 49" fill="#71965F"/><path d="M80 12L62 102M243 12L260 102" stroke="#F4E9D4" strokeWidth="5"/></>:<><path d="M40 0L145 112H0ZM280 0L320 112H175Z" fill={kind==='club'?'#C077F0':'#FF5C1A'} opacity=".65"/><path d="M120 0L210 112H60ZM200 0L260 112H110Z" fill="#FFBC73" opacity=".35"/><circle cx="160" cy="35" r="18" fill="#FFE0A8"/>{Array.from({length:12},(_,i)=><g key={i} fill="#17151B"><circle cx={i*29} cy={83+(i%3)*5} r="11"/><rect x={i*29-14} y={92+(i%3)*5} width="28" height="30" rx="10"/></g>)}</>}
 </svg>
}
function Progress({label,value}:{label:string;value:number|null}){
 if(value===null)return <p className="ep-card-note">{label} indisponible</p>
 const bounded=Math.max(0,Math.min(100,value))
 return <><div className="ep-progress-label"><span>{label}</span><strong>{fmt.format(value)} %</strong></div><div className="ep-progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={bounded}><span style={{width:bounded+'%'}}/></div></>
}
export default function EventCard({event,data,featured=false,onOpen}:{event:DemoEvent;data:Dataset;featured?:boolean;onOpen?:(space?:Space)=>void}){
 const {state,metrics:m,days,availability,free,progress,visual}=cardModel(data,event)
 const full=featured||state==='past'
 return <article className={featured?'ep-featured ep-card ep-premium-featured':'ep-event-row ep-card ep-premium-row'} data-state={state}>
 {featured&&<div className="ep-featured-heading"><div className="ep-event-heading"><Visual kind={visual}/><div className="ep-event-ident"><div className="ep-featured-state"><span className="ep-event-state">{labels[state]}{state==='upcoming'&&free?' · Gratuit':''}</span>{days!==null&&<span className="ep-countdown">{days===0?'Aujourd’hui':'J−'+days}</span>}</div><h3>{event.title}</h3><p><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>{date(event.startsAt)}</p><p><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>{event.location}</p></div></div></div>}
 <div className="ep-card-body">
 {!featured&&<div className="ep-event-heading"><Visual kind={visual}/><div className="ep-event-ident"><div className="ep-row-state"><span className="ep-event-state">{labels[state]}{state==='upcoming'&&free?' · Gratuit':''}</span>{days!==null&&<span className="ep-countdown">{days===0?'Aujourd’hui':'J−'+days}</span>}</div><h3>{event.title}</h3><p><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>{date(event.startsAt)}</p><p><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>{event.location}</p></div></div>}
 {state==='draft'?<><div className="ep-progress-label"><span>Configuration</span><strong>{progress} / 4</strong></div><Progress label="Progression" value={progress*25}/>{featured&&<ul>{Object.entries(event.configuration).map(([k,v])=><li key={k}>{v?'✓':'○'} {({info:'Informations générales',location:'Date et localisation',media:'Visuels',ticketing:'Billetterie'} as Record<string,string>)[k]}</li>)}</ul>}</>:state==='cancelled'?<p className="ep-card-note">Événement annulé. Historique conservé.</p>:state==='unknown'?<p className="ep-card-note">Dates à vérifier avant de déterminer la situation.</p>:<>
 <div className="ep-event-metrics"><div><span>{state==='live'?'Entrées validées':'Places réservées'}</span><strong className="ep-metric-ratio">{state==='live'?m.entered:m.reserved}<span className="ep-metric-capacity"> / {state==='live'?m.reserved:m.capacity}</span></strong></div>{full&&state!=='live'&&!free&&<div><span>Revenus nets estimés</span><strong>{fmt.format(m.net)} FCFA</strong></div>}{state==='live'&&<div><span>Agents affectés</span><strong>{m.agents}</strong></div>}{state==='past'&&<div><span>Entrées validées</span><strong>{m.entered}</strong></div>}</div>
 <Progress label={state==='live'?'Taux d’entrée':'Remplissage'} value={state==='live'?m.admissionRate:m.fill}/>
 {featured&&state==='upcoming'&&<div className="ep-featured-meta"><span>{fmt.format(m.remaining)} places restantes</span><span>{fmt.format(m.agents)} agents affectés</span></div>}
 {!featured&&state==='upcoming'&&!availability&&m.capacity>0&&<p className="ep-card-note">{fmt.format(m.remaining)} places restantes</p>}
 {availability&&<p className="ep-stock" data-stock={availability}>{availability==='full'?'Complet':'Billetterie bientôt complète · '+m.remaining+' places restantes'}</p>}
 </>}
 <EventActions state={state} title={event.title} reserved={m.reserved} onOpen={onOpen}/>
 </div></article>
}
