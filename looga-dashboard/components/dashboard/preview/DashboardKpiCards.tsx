import type { ReactNode } from 'react'
import type { DashboardKpis } from '@/lib/dashboard/kpis'
import type { periodAnalysis } from '@/lib/dashboard/periods'
import { DashboardPanel, DashboardButton } from './DashboardUI'

type Changes = ReturnType<typeof periodAnalysis>['changes']
const number = new Intl.NumberFormat('fr-FR')
const percent = new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
function Money({value}:{value:number|null}){
 return value===null?<span className="dash-kpi-value">—</span>:<span className="dash-money"><span className="dash-kpi-value">{number.format(value)}</span><span className="dash-kpi-unit">FCFA</span></span>
}
function Trend({value,compare}:{value:number|null;compare:boolean}){
 if(!compare)return null
 if(value===null)return <p className="dash-muted dash-kpi-caption">Comparaison indisponible</p>
 return <p className="dash-trend" data-direction={value>0?'up':value<0?'down':'flat'}><span aria-hidden="true">{value>0?'↗':value<0?'↘':'→'} </span>{value>0?'+':''}{percent.format(value)} %<span className="dash-muted dash-kpi-caption"> · période précédente</span></p>
}
const paths={wallet:'M3 6h18v14H3z M3 6l14-3v3 M16 12h5v4h-5z',ticket:'M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z M15 7v2 M15 12v2 M15 17v1',fill:'M12 3v9h9 M21 14a9 9 0 1 1-11-11 M14 3a9 9 0 0 1 7 7',calendar:'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18'}
function MetricIcon({name}:{name:keyof typeof paths}){
 return <svg className="dash-kpi-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
function CardHeading({icon,children}:{icon:keyof typeof paths;children:ReactNode}){
 return <div className="dash-kpi-heading"><MetricIcon name={icon}/><h2>{children}</h2></div>
}
export function FinanceCard({current,changes,compare}:{current:DashboardKpis;changes:Changes;compare:boolean}){
 return <DashboardPanel tone="dark"><div className="dash-kpi-heading"><h2 className="dash-muted">Performance financière</h2><MetricIcon name="wallet"/></div><div className="dash-kpi-group"><p className="dash-muted">Revenus nets</p><Money value={current.net}/><Trend value={changes.net} compare={compare}/></div><div className="dash-kpi-divider"/><div className="dash-kpi-group dash-kpi-secondary"><p className="dash-muted">Chiffre d’affaires</p><Money value={current.gross}/><Trend value={changes.gross} compare={compare}/></div><p className="dash-muted dash-kpi-caption">Commission organisateur : 8 % · Aucun frais acheteur.</p></DashboardPanel>
}
export function CommerceCards({current,changes,compare}:{current:DashboardKpis;changes:Changes;compare:boolean}){
 const fill=current.fillRate
 return <div className="dash-commercial-grid">
  <DashboardPanel><CardHeading icon="ticket">Billets vendus</CardHeading><p className="dash-kpi-value">{number.format(current.paidTickets)}</p><Trend value={changes.paidTickets} compare={compare}/><p className="dash-muted dash-kpi-caption">Billets payants confirmés, hors retours.</p></DashboardPanel>
  <DashboardPanel><CardHeading icon="fill">Taux de remplissage</CardHeading><p className="dash-kpi-value">{fill===null?'—':percent.format(fill)+' %'}</p>{fill!==null&&<div className="dash-fill-track" role="meter" aria-label="Taux de remplissage" aria-valuemin={0} aria-valuemax={Math.max(100,fill)} aria-valuenow={fill}><div className="dash-fill-bar" style={{width:Math.max(0,Math.min(100,fill))+'%'}}/></div>}<Trend value={changes.fillRate} compare={compare}/><p className="dash-muted dash-kpi-caption">{fill===null?'Capacité non disponible':number.format(current.reserved)+' / '+number.format(current.capacity)+' places'}</p>{current.excludedCapacityEvents>0&&<p className="dash-kpi-warning">Couverture partielle : {current.excludedCapacityEvents} événement(s) sans capacité.</p>}{fill!==null&&fill>100&&<p className="dash-kpi-warning">Capacité dépassée : données à vérifier.</p>}</DashboardPanel>
 </div>
}
export function SituationCards({current,onEvents,onPayout}:{current:DashboardKpis;onEvents:()=>void;onPayout:()=>void}){
 return <div className="dash-situation-grid"><DashboardPanel><CardHeading icon="calendar">Événements à venir</CardHeading><p className="dash-kpi-value">{number.format(current.upcoming)}</p><p className="dash-muted dash-kpi-caption">Situation actuelle · hors filtre</p><DashboardButton variant="ghost" onClick={onEvents}>Voir les événements</DashboardButton></DashboardPanel><DashboardPanel><CardHeading icon="wallet">Solde disponible</CardHeading><Money value={current.available}/><p className="dash-muted dash-kpi-caption">Solde net · hors filtre</p><DashboardButton variant="secondary" disabled={current.available===null||current.available<=0} onClick={onPayout}>Demander un reversement</DashboardButton></DashboardPanel></div>
}
