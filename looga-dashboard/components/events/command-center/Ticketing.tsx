'use client'
import {useState} from 'react'
import type {Dataset,DemoEvent} from '@/lib/events/types'
import {ticketingModel,type RevenueMode} from '@/lib/events/ticketing-model'
import {lifecycle} from '@/lib/events/lifecycle'
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(n:number)=>fmt.format(n)+' FCFA'
const pct=(n:number|null)=>n===null?'Indisponible':fmt.format(n)+' %'
export default function EventTicketing({data,event,onReservations}:{data:Dataset;event:DemoEvent;onReservations:(id:string)=>void}){
 const [mode,setMode]=useState<RevenueMode>('net')
 const m=ticketingModel(data,event,mode),state=lifecycle(event,data.asOf),historical=state==='past'||state==='cancelled'
 return <div className="ep-ticketing">
 <div className="ep-list-heading"><p>Réservations confirmées · simulation</p><div className="ep-revenue-switch" role="group" aria-label="Montant des revenus"><button type="button" aria-pressed={mode==='gross'} onClick={()=>setMode('gross')}>Brut</button><button type="button" aria-pressed={mode==='net'} onClick={()=>setMode('net')}>Net</button></div></div>
 {state==='cancelled'&&<p className="ep-command-warning">Montants historiques avant traitement des annulations et remboursements. Aucun versement simulé.</p>}
 <div className="ep-command-kpis"><div><span>{mode==='net'?'Revenus nets estimés':'Ventes brutes'}</span><strong>{money(m.revenue)}</strong><small>Commission Looga (8 %) : {money(m.fee)}</small></div><div><span>Places réservées</span><strong>{fmt.format(m.reserved)} / {fmt.format(m.capacity)}</strong></div><div><span>{historical?'Places non réservées':'Places disponibles'}</span><strong>{fmt.format(m.remaining)}</strong></div><div><span>Remplissage</span><strong>{pct(m.fill)}</strong></div></div>
 <h3>Catégories de billets</h3>
 {m.categories.length===0?<p>Aucune catégorie configurée.</p>:<div className="ep-ticket-categories">{m.categories.map(t=><article key={t.id} className="ep-ticket-category"><div className="ep-list-heading"><strong>{t.name}</strong><span>{t.price===0?'Gratuit':money(t.price)}</span></div><div className="ep-progress-label"><span>{t.reserved} / {t.capacity} réservées</span><strong>{pct(t.fill)}</strong></div>{t.fill!==null&&<div className="ep-progress" role="progressbar" aria-label={'Remplissage '+t.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.max(0,t.fill))}><span style={{width:Math.min(100,Math.max(0,t.fill))+'%'}}/></div>}<div className="ep-list-heading"><span>{t.remaining} {historical?'non réservées':'disponibles'}</span><strong>{money(t.revenue)}</strong></div><button className="ep-secondary" type="button" onClick={()=>onReservations(t.id)}>Voir les réservations</button></article>)}</div>}
 <p className="ep-card-note">Les montants excluent les frais acheteur. Les revenus nets sont estimés, et ne constituent pas un solde à verser.</p>
 </div>
}
