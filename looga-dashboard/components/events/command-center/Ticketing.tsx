'use client'
import {useState} from 'react'
import type {CommandMetrics} from '@/lib/events/command-center/contracts'
import type {Lifecycle} from '@/lib/events/types'
import type {Dataset,DemoEvent} from '@/lib/events/types'
import {ticketingModel,type RevenueMode} from '@/lib/events/ticketing-model'
import {lifecycle} from '@/lib/events/lifecycle'
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(n:number)=>fmt.format(n)+' FCFA'
const pct=(n:number|null)=>n===null?'Indisponible':fmt.format(n)+' %'
export default function EventTicketing({data,event,onReservations,canonical,stateOverride}:{data:Dataset;event:DemoEvent;onReservations:(id:string)=>void;canonical?:CommandMetrics;stateOverride?:Lifecycle}){
 const [mode,setMode]=useState<RevenueMode>('net')
 const legacy=ticketingModel(data,event,mode),state=stateOverride??lifecycle(event,data.asOf),historical=state==='past'||state==='cancelled'||state==='unknown'
 const m=canonical?{revenue:mode==='net'?canonical.organizerNetEstimate:canonical.gross,fee:canonical.organizerCommissionEstimate,reserved:canonical.places,capacity:canonical.capacity,remaining:canonical.remaining,fill:canonical.fillPercent,categories:canonical.categories.map(c=>({...c,reserved:c.places,fill:c.fillPercent,revenue:mode==='net'?c.organizerNetEstimate:c.gross}))}:legacy
 return <div className="ep-ticketing">
 <div className="ep-list-heading"><p>Réservations confirmées · simulation</p><div className="ep-revenue-switch" role="group" aria-label="Montant des revenus"><button type="button" aria-pressed={mode==='gross'} onClick={()=>setMode('gross')}>Brut</button><button type="button" aria-pressed={mode==='net'} onClick={()=>setMode('net')}>Net</button></div></div>
 {state==='cancelled'&&<p className="ep-command-warning">Montants historiques avant traitement des annulations et remboursements. Aucun versement simulé.</p>}
 <div className="ep-command-kpis"><div><span>{mode==='net'?'Revenus nets estimés':'Ventes brutes'}</span><strong>{money(m.revenue)}</strong><small>Commission Looga (8 %) : {money(m.fee)}</small></div><div><span>Places réservées</span><strong>{fmt.format(m.reserved)} / {m.capacity===null?'Indisponible':fmt.format(m.capacity)}</strong></div><div><span>{historical?'Places non réservées':'Places disponibles'}</span><strong>{m.remaining===null?'Indisponible':fmt.format(m.remaining)}</strong></div><div><span>Remplissage</span><strong>{pct(m.fill)}</strong></div></div>
 <h3>Catégories de billets</h3>
 {m.categories.length===0?<p>Aucune catégorie configurée.</p>:<div className="ep-ticket-categories">{m.categories.map(t=><article key={t.id} className="ep-ticket-category"><div className="ep-list-heading"><strong>{t.name}</strong><span>{t.price===0?'Gratuit':money(t.price)}</span></div>{!historical&&<span className="cc-status-tag" data-status={t.remaining===0?"cancelled":t.fill!==null&&t.fill>=90?"pending":"confirmed"}>{t.remaining===null?"Disponibilité indéterminée":t.remaining===0?"Complet":t.fill!==null&&t.fill>=90?"Disponibilité limitée":"Disponible"}</span>}<div className="ep-progress-label"><span>{t.reserved} / {t.capacity??'Indisponible'} réservées</span><strong>{pct(t.fill)}</strong></div>{t.fill!==null&&<div className="ep-progress" role="progressbar" aria-label={'Remplissage '+t.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100,Math.max(0,t.fill))}><span style={{width:Math.min(100,Math.max(0,t.fill))+'%'}}/></div>}<div className="ep-list-heading"><span>{t.remaining??'Indisponible'} {historical?'non réservées':'disponibles'}</span><div className="cc-category-revenue"><small>{mode==='net'?'Revenus nets estimés':'Ventes brutes'}</small><strong>{money(t.revenue)}</strong></div></div><button className="ep-secondary" type="button" onClick={()=>onReservations(t.id)}>Voir les réservations</button></article>)}</div>}
 <p className="ep-card-note cc-financial-note">Les montants excluent les frais acheteur. Les revenus nets sont estimés, et ne constituent pas un solde à verser.</p>
 </div>
}
