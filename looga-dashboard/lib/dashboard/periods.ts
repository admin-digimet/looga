import type { DashboardPeriod, DashboardSnapshot } from './model'
import { calculateKpis, relativeChange, type DashboardWindow } from './kpis'

const DAY = 86400000
export const PERIOD_OPTIONS: readonly { id: DashboardPeriod; label: string }[] = [
 {id:'7d',label:'7 jours'},{id:'30d',label:'30 jours'},{id:'90d',label:'90 jours'},
 {id:'year',label:'Cette année'},{id:'all',label:'Tout'}
]
export const DEFAULT_PERIOD: DashboardPeriod = '30d'
export function periodWindows(period: DashboardPeriod, asOf: string): {current:DashboardWindow;previous:DashboardWindow|null} {
 const now=Date.parse(asOf)
 if(!Number.isFinite(now))throw new RangeError('Invalid reference date')
 const end=now+1
 if(period==='all')return {current:{start:-8640000000000000,end:8640000000000000},previous:null}
 const days=period==='7d'?7:period==='30d'?30:period==='90d'?90:null
 const start=days!==null?end-days*DAY:Date.UTC(new Date(now).getUTCFullYear(),0,1)
 return {current:{start,end},previous:{start:start-(end-start),end:start}}
}
export function periodAnalysis(snapshot:DashboardSnapshot,period:DashboardPeriod){
 const windows=periodWindows(period,snapshot.asOf)
 const current=calculateKpis(snapshot,windows.current)
 const previous=windows.previous?calculateKpis(snapshot,windows.previous):null
 return {windows,current,previous,changes:{
  gross:relativeChange(current.gross,previous?.gross??null),
  net:relativeChange(current.net,previous?.net??null),
  paidTickets:relativeChange(current.paidTickets,previous?.paidTickets??null),
  fillRate:relativeChange(current.fillRate,previous?.fillRate??null),
 }}
}
