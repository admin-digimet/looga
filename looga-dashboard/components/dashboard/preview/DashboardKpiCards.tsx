'use client'
import { useId, useState } from 'react'
import type { DashboardKpis } from '@/lib/dashboard/kpis'
import type { periodAnalysis } from '@/lib/dashboard/periods'
import { DashboardPanel } from './DashboardUI'

type Changes = ReturnType<typeof periodAnalysis>['changes']
const number = new Intl.NumberFormat('fr-FR')
const percent = new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
function Money({value}:{value:number|null}){
 return value===null?<span className="dash-kpi-value">—</span>:<span className="dash-money"><span className="dash-kpi-value">{number.format(value)}</span><span className="dash-kpi-unit">FCFA</span></span>
}
function Trend({value,compare}:{value:number|null;compare:boolean}){
 if(!compare)return null
 if(value===null)return <p className="dash-muted dash-kpi-caption">Comparaison indisponible</p>
 return <p className="dash-trend" data-direction={value>0?'up':value<0?'down':'flat'}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{display:'inline-block',verticalAlign:'middle',marginRight:4}}><path d={value>0?'M7 17 17 7M7 7h10v10':value<0?'M7 7l10 10M7 17h10V7':'M4 12h16m-6-6 6 6-6 6'}/></svg>{value>0?'+':''}{percent.format(value)} %<span className="dash-sr-only"> par rapport à la période précédente</span></p>
}
const paths={wallet:'M3 6h18v14H3z M3 6l14-3v3 M16 12h5v4h-5z',ticket:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z M15 7v2 M15 12v2 M15 17v1',fill:'M12 3v9h9 M21 14a9 9 0 1 1-11-11 M14 3a9 9 0 0 1 7 7',calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18'}
function MetricIcon({name}:{name:keyof typeof paths}){
 return <svg className="dash-kpi-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}

export function FinanceCard({current,changes,compare}:{current:DashboardKpis;changes:Changes;compare:boolean}){
 const [metric,setMetric]=useState<'net'|'gross'>('net')
 const [expanded,setExpanded]=useState(false)
 const detailId=useId()
 const fill=current.fillRate
 return <DashboardPanel tone="dark">
  <div className="dash-cockpit">
   <div className="dash-kpi-heading"><h2 className="dash-muted">Performance financière</h2><button type="button" className="dash-cockpit-info" aria-label="Détail des revenus et de la commission" aria-expanded={expanded} aria-controls={detailId} onClick={()=>setExpanded(v=>!v)}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/></svg></button></div>
   <div className="dash-kpi-group" aria-live="polite"><p className="dash-muted">{metric==='net'?'Revenus nets':'Chiffre d’affaires'}</p><Money value={current[metric]}/><Trend value={changes[metric]} compare={compare}/></div>
   <div className="dash-cockpit-toggle" role="group" aria-label="Indicateur financier">
    <button type="button" aria-pressed={metric==='net'} onClick={()=>setMetric('net')}>Revenus nets</button>
    <button type="button" aria-pressed={metric==='gross'} onClick={()=>setMetric('gross')}>Chiffre d’affaires</button>
   </div>
   <div id={detailId} className="dash-cockpit-details" hidden={!expanded}>
    <dl><div><dt>Chiffre d’affaires</dt><dd>{number.format(current.gross)}</dd></div><div><dt>Commission Looga</dt><dd>−{number.format(current.gross-current.net)}</dd></div><div><dt>Revenus nets</dt><dd>{number.format(current.net)}</dd></div></dl>
    <p className="dash-muted dash-kpi-caption">Montants en FCFA · Commission organisateur : 8 % · Aucun frais acheteur. Montant net de commission issu des ventes enregistrées, sans nouvelle déduction.</p>
   </div>
   <div className="dash-kpi-divider"/>
   <div className="dash-cockpit-metrics">
    <section className="dash-kpi-group"><div className="dash-cockpit-label"><MetricIcon name="ticket"/><h3>Billets payants</h3></div><p className="dash-kpi-value">{number.format(current.paidTickets)}</p><Trend value={changes.paidTickets} compare={compare}/><p className="dash-muted dash-kpi-caption">Confirmés, hors retours</p></section>
    <section className="dash-kpi-group"><div className="dash-cockpit-label"><MetricIcon name="fill"/><h3>Remplissage</h3></div><p className="dash-kpi-value">{fill===null?'—':percent.format(fill)+' %'}</p>{fill!==null&&<div className="dash-fill-track" role="meter" aria-label="Taux de remplissage" aria-valuemin={0} aria-valuemax={Math.max(100,fill)} aria-valuenow={fill}><div className="dash-fill-bar" style={{width:Math.max(0,Math.min(100,fill))+'%'}}/></div>}<Trend value={changes.fillRate} compare={compare}/><p className="dash-muted dash-kpi-caption">{fill===null?'Capacité non disponible':number.format(current.reserved)+' / '+number.format(current.capacity)+' places'}</p></section>
   </div>
   {compare&&<p className="dash-muted dash-kpi-caption dash-cockpit-comparison">Variations par rapport à la période précédente.</p>}
   {current.excludedCapacityEvents>0&&<p className="dash-cockpit-warning">Couverture partielle : {current.excludedCapacityEvents} {current.excludedCapacityEvents===1?'événement':'événements'} sans capacité.</p>}
   {fill!==null&&fill>100&&<p className="dash-cockpit-warning">Capacité dépassée : données à vérifier.</p>}
  </div>
 </DashboardPanel>
}
export function SituationCards({current,onEvents,onPayout}:{current:DashboardKpis;onEvents:()=>void;onPayout:()=>void}){
 return <DashboardPanel><div className="dash-situation-compact">
  <div className="dash-situation-row"><span className="dash-situation-icon"><MetricIcon name="wallet"/></span><div className="dash-kpi-group"><h2>Solde disponible</h2><Money value={current.available}/><p className="dash-muted dash-kpi-caption">Solde net · hors filtre</p></div><button type="button" className="dash-situation-action" aria-label="Demander un reversement" title="Demander un reversement" disabled={current.available===null||current.available<=0} onClick={onPayout}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17 17 7M7 7h10v10"/></svg></button></div>
  <div className="dash-situation-divider"/>
  <button type="button" className="dash-situation-row dash-situation-events" onClick={onEvents}><span className="dash-situation-icon"><MetricIcon name="calendar"/></span><span className="dash-kpi-group"><span className="dash-situation-label">Événements à venir</span><span className="dash-kpi-value">{number.format(current.upcoming)}</span><span className="dash-muted dash-kpi-caption">Situation actuelle · hors filtre</span></span><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6"/></svg></button>
 </div></DashboardPanel>
}
