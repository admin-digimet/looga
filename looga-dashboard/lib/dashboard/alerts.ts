import type { AlertPriority, DashboardSnapshot } from './model'
import { upcomingEvents, upcomingEventSummary } from './upcoming'
export type DashboardAlert = {id:string;priority:AlertPriority;title:string;detail:string;action:string;target:'team'|'event'|'payout';eventId?:string}
export const ALERT_RULES={scannerHours:48,lowStockRatio:.1,lowFillDays:7,lowFillPercent:30} as const
const rank:Record<AlertPriority,number>={urgent:0,warning:1,suggestion:2}
export function dashboardAlerts(snapshot:DashboardSnapshot):DashboardAlert[]{
 const now=Date.parse(snapshot.asOf)
 if(!Number.isFinite(now))throw new RangeError('Invalid alert clock')
 const alerts:DashboardAlert[]=[]
 for(const e of upcomingEvents(snapshot)){
  const hours=(Date.parse(e.startsAt)-now)/3600000
  const s=upcomingEventSummary(snapshot,e)
  if(hours<=ALERT_RULES.scannerHours&&e.requiresScanner===true&&e.scannerCount===0)alerts.push({id:'scanner:'+e.id,priority:'urgent',title:'Aucun agent de contrôle affecté',detail:e.title+' · événement dans moins de 48 h',action:'Gérer l’équipe',target:'team',eventId:e.id})
  if(e.capacity!==null&&e.capacity>0&&e.remaining!==null&&e.remaining>0&&e.remaining/e.capacity<=ALERT_RULES.lowStockRatio)alerts.push({id:'stock:'+e.id,priority:'warning',title:'Stock de billets bientôt épuisé',detail:e.title+' · '+e.remaining+' place(s) disponible(s)',action:'Gérer la billetterie',target:'event',eventId:e.id})
  if(hours<=ALERT_RULES.lowFillDays*24&&s.fillRate!==null&&s.fillRate<ALERT_RULES.lowFillPercent)alerts.push({id:'fill:'+e.id,priority:'warning',title:'Remplissage faible à l’approche de l’événement',detail:e.title+' · '+new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(s.fillRate)+' % rempli',action:'Voir l’événement',target:'event',eventId:e.id})
 }
 for(const e of snapshot.events)if(e.status==='draft'&&e.draftComplete===false)alerts.push({id:'draft:'+e.id,priority:'suggestion',title:'Brouillon à compléter',detail:e.title,action:'Reprendre le brouillon',target:'event',eventId:e.id})
 for(const p of snapshot.payouts??[])if(p.status==='rejected')alerts.push({id:'payout:'+p.id,priority:'urgent',title:'Reversement refusé',detail:p.reason??'Consulte le détail de la demande.',action:'Voir le reversement',target:'payout'})
 return alerts.sort((a,b)=>rank[a.priority]-rank[b.priority]||a.id.localeCompare(b.id))
}
