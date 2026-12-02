'use client'
import { useRef,useState } from 'react'
import type { DashboardSnapshot,DashboardEvent } from '@/lib/dashboard/model'
import { upcomingEvents,upcomingEventSummary } from '@/lib/dashboard/upcoming'
import { DashboardButton,DashboardPanel,DashboardEmpty } from './DashboardUI'
const date=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'Africa/Abidjan'})
const time=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',timeZone:'Africa/Abidjan'})
const shortMonth=new Intl.DateTimeFormat('fr-FR',{month:'short',timeZone:'Africa/Abidjan'})
const number=new Intl.NumberFormat('fr-FR')
const percent=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
export default function DashboardUpcoming({snapshot,onCreate}:{snapshot:DashboardSnapshot;onCreate:()=>void}){
 const events=upcomingEvents(snapshot)
 const summaries=events.slice(0,3).map(e=>upcomingEventSummary(snapshot,e))
 const [selected,setSelected]=useState<DashboardEvent|null>(null)
 const [mode,setMode]=useState<'all'|'event'>('all')
 const dialog=useRef<HTMLDialogElement>(null)
 function open(event?:DashboardEvent){setSelected(event??null);setMode(event?'event':'all');dialog.current?.showModal()}
 const main=summaries[0]
 return <DashboardPanel><div className="dash-upcoming-heading dash-section-heading"><h2>Prochains événements</h2>{events.length>0&&<DashboardButton variant="ghost" onClick={()=>open()}>Voir tout</DashboardButton>}</div>
 {!main?<><DashboardEmpty title="Aucun événement à venir" detail="Prépare ton prochain événement et retrouve-le ici après publication."/><DashboardButton onClick={onCreate}>Créer un événement</DashboardButton></>:<>
 <div className="dash-upcoming-main"><div className="dash-upcoming-heading"><span className="dash-upcoming-label">PROCHAIN ÉVÉNEMENT</span><span className="dash-countdown">{main.days===0?'Jour J':'J-'+main.days}</span></div>
 <h3>{main.event.title}</h3><p className="dash-upcoming-label">{date.format(new Date(main.event.startsAt))} · {time.format(new Date(main.event.startsAt))}</p>
 <div className="dash-upcoming-metrics"><div><p className="dash-upcoming-label">Billets réservés</p><strong>{number.format(main.reserved)} / {main.capacity===null?'—':number.format(main.capacity)}</strong></div><div><p className="dash-upcoming-label">Revenus nets</p><strong>{number.format(main.net)} FCFA</strong></div></div>
 <div className="dash-upcoming-heading"><span className="dash-upcoming-label">Taux de remplissage</span><strong>{main.fillRate===null?'—':percent.format(main.fillRate)+' %'}</strong></div>
 {main.fillRate!==null&&<div className="dash-fill-track" role="meter" aria-label="Remplissage" aria-valuemin={0} aria-valuemax={Math.max(100,main.fillRate)} aria-valuenow={main.fillRate}><div className="dash-fill-bar" style={{width:Math.min(100,main.fillRate)+'%'}}/></div>}
 {main.fillRate!==null&&main.fillRate>100&&<p className="dash-upcoming-label">Capacité dépassée : vérifier les données.</p>}
 <DashboardButton onClick={()=>open(main.event)}>Gérer l’événement <span aria-hidden="true">→</span></DashboardButton></div>
 {summaries.slice(1).map(s=><button key={s.event.id} type="button" className="dash-upcoming-row" onClick={()=>open(s.event)}><span className="dash-upcoming-date"><strong>{new Date(s.event.startsAt).getUTCDate()}</strong><span>{shortMonth.format(new Date(s.event.startsAt))}</span></span><span className="dash-upcoming-row-copy"><strong>{s.event.title}</strong><span className="dash-muted">{time.format(new Date(s.event.startsAt))} · {s.fillRate===null?'Remplissage indisponible':percent.format(s.fillRate)+' % rempli'}</span></span><span aria-hidden="true">›</span></button>)}
 </>}
 <dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-upcoming-title"><div className="dash-stack"><h2 id="dash-upcoming-title">{mode==='all'?'Tous les événements à venir':selected?.title}</h2><p className="dash-muted">Aperçu uniquement. Aucun événement réel n’est modifié.</p>{mode==='all'?events.map(e=><DashboardButton key={e.id} variant="secondary" onClick={()=>{setSelected(e);setMode('event')}}>{date.format(new Date(e.startsAt))} · {e.title}</DashboardButton>):selected&&<p>{date.format(new Date(selected.startsAt))} · {time.format(new Date(selected.startsAt))}</p>}<div className="dash-row">{mode==='event'&&<DashboardButton variant="secondary" onClick={()=>setMode('all')}>Tous les événements</DashboardButton>}<DashboardButton onClick={()=>dialog.current?.close()}>Fermer</DashboardButton></div></div></dialog>
 </DashboardPanel>
}
