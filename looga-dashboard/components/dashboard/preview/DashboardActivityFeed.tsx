'use client'
import {useRef,useState} from 'react'
import type { DashboardSnapshot,DashboardActivity,ActivityCategory } from '@/lib/dashboard/model'
import { activityFeed,activityAge,ACTIVITY_FILTERS,type ActivityFilter } from '@/lib/dashboard/activity'
import { DashboardPanel,DashboardButton } from './DashboardUI'
const labels:Record<ActivityCategory,string>={sales:'Ventes',events:'Événements',finance:'Finances',team:'Équipe'}
const paths:Record<ActivityCategory,string>={sales:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z M15 7v2 M15 12v2 M15 17v1',events:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M8 15l3 3 5-5',finance:'M3 6h18v14H3z M3 6l14-3v3 M16 12h5v4h-5z',team:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M19 8v6 M16 11h6'}
const absolute=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'})
function ActivityRow({item,asOf,onOpen}:{item:DashboardActivity;asOf:string;onOpen:()=>void}){
 return <button className="dash-activity-row" type="button" onClick={onOpen}>
  <span className="dash-activity-icon" data-category={item.category}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[item.category]}/></svg></span>
  <span className="dash-activity-copy"><strong>{item.title}</strong><span className="dash-muted">{item.detail}</span><span className="dash-sr-only">{labels[item.category]}</span></span>
  <time className="dash-muted dash-activity-time" dateTime={item.occurredAt} title={absolute.format(new Date(item.occurredAt))}>{activityAge(item.occurredAt,asOf).replace(/^Il y a /,'')}</time><span aria-hidden="true">›</span>
 </button>
}
export default function DashboardActivityFeed({snapshot}:{snapshot:DashboardSnapshot}){
 const [filter,setFilter]=useState<ActivityFilter>('all')
 const [selected,setSelected]=useState<DashboardActivity|null>(null)
 const dialog=useRef<HTMLDialogElement>(null)
 const items=activityFeed(snapshot,filter)
 function open(item:DashboardActivity|null){setSelected(item);dialog.current?.showModal()}
 return <DashboardPanel>
  <div className="dash-upcoming-heading dash-section-heading"><h2>Activité récente</h2>{items.length>0&&<DashboardButton variant="ghost" onClick={()=>open(null)}>Voir tout</DashboardButton>}</div>
  <div className="dash-period-controls" role="group" aria-label="Catégorie d’activité">{ACTIVITY_FILTERS.map(f=><button key={f.id} type="button" className="dash-period-button" aria-pressed={filter===f.id} onClick={()=>setFilter(f.id)}>{f.label}</button>)}</div>
  <p className="dash-muted dash-kpi-caption" aria-live="polite">{items.length?Math.min(5,items.length)+' sur '+items.length+(items.length===1?' activité':' activités'):'Aucune activité dans cette catégorie'}</p>
  {items.length?<div className="dash-activity-list">{items.slice(0,5).map(item=><ActivityRow key={item.id} item={item} asOf={snapshot.asOf} onOpen={()=>open(item)}/>)}</div>:<div className="dash-chart-space"><p className="dash-muted">{filter==='all'?'Les prochaines activités de ton organisation apparaîtront ici.':'Aucune activité pour ce filtre.'}</p>{filter!=='all'&&<DashboardButton variant="ghost" onClick={()=>setFilter('all')}>Afficher toutes les activités</DashboardButton>}</div>}
  <dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-activity-dialog-title"><div className="dash-stack"><h2 id="dash-activity-dialog-title">{selected?selected.title:'Historique des activités'}</h2><p className="dash-muted">Aperçu uniquement · données fictives.</p>{selected?<><p>{selected.detail}</p><p>{labels[selected.category]} · {absolute.format(new Date(selected.occurredAt))}</p><DashboardButton variant="secondary" onClick={()=>setSelected(null)}>Retour à l’historique</DashboardButton></>:<div className="dash-activity-list">{items.map(item=><ActivityRow key={item.id} item={item} asOf={snapshot.asOf} onOpen={()=>setSelected(item)}/>)}</div>}<DashboardButton onClick={()=>dialog.current?.close()}>Fermer</DashboardButton></div></dialog>
 </DashboardPanel>
}
