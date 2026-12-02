import type { DashboardSnapshot } from './model'
import type { DashboardAlert } from './alerts'
import { upcomingEvents } from './upcoming'
export type ActionKind='create'|'edit'|'tickets'|'sales'|'payout'|'team'|'scan'|'stats'
export type ContextAction={kind:ActionKind;title:string;detail:string;eventId?:string}
export const PREPARATION_DAYS=7
export function contextualActions(snapshot:DashboardSnapshot,alerts:readonly DashboardAlert[]):ContextAction[]{
 const now=Date.parse(snapshot.asOf)
 if(!Number.isFinite(now))throw new RangeError('Invalid reference date')
 const upcoming=upcomingEvents(snapshot)
 const live=snapshot.events.filter(e=>e.status==='published'&&Date.parse(e.startsAt)<=now&&e.endsAt!==undefined&&Date.parse(e.endsAt)>now).sort((a,b)=>Date.parse(a.startsAt)-Date.parse(b.startsAt)||a.id.localeCompare(b.id))[0]
 const draft=snapshot.events.filter(e=>e.status==='draft').sort((a,b)=>a.id.localeCompare(b.id))[0]
 const past=snapshot.events.filter(e=>e.status==='past'||(e.status==='published'&&e.endsAt!==undefined&&Date.parse(e.endsAt)<=now)).sort((a,b)=>Date.parse(b.endsAt??b.startsAt)-Date.parse(a.endsAt??a.startsAt)||a.id.localeCompare(b.id))[0]
 const available=snapshot.balance?.basis==='net'&&snapshot.balance.availableXof>0
 const sales:ContextAction={kind:'sales',title:'Consulter mes ventes',detail:'Suivre les performances'}
 const team:ContextAction={kind:'team',title:'Gérer mon équipe',detail:'Organiser les accès'}
 const payout:ContextAction={kind:'payout',title:'Demander un reversement',detail:'Récupérer mes revenus'}
 let candidates:ContextAction[]
 if(!snapshot.organizer.hasPublishedBefore&&!live&&!upcoming.length&&!past){
  // Permanent creation CTA already exists in the header; onboarding owns first-event creation.
  candidates=draft?[{kind:'edit',title:'Reprendre mon brouillon',detail:draft.title,eventId:draft.id}]:[]
 }else if(live){
  candidates=[...(live.requiresScanner===false?[]:[{kind:'scan' as const,title:'Suivre les entrées',detail:live.title,eventId:live.id}]),{...team,eventId:live.id},sales,...(available?[payout]:[])]
 }else if(upcoming[0]&&Date.parse(upcoming[0].startsAt)-now<=PREPARATION_DAYS*86400000){
  const e=upcoming[0]
  candidates=[{kind:'edit',title:'Modifier mon événement',detail:e.title,eventId:e.id},{kind:'tickets',title:'Gérer la billetterie',detail:e.title,eventId:e.id},sales,team,...(available?[payout]:[])]
 }else if(!upcoming.length&&past){
  candidates=[{kind:'stats',title:'Consulter les statistiques',detail:past.title,eventId:past.id},...(available?[payout]:[]),sales]
 }else{
  candidates=[sales,...(available?[payout]:[]),team]
 }
 const blocked=(a:ContextAction)=>alerts.some(x=>{
  if(x.target==='payout')return a.kind==='payout'
  const sameEvent=!a.eventId||!x.eventId||a.eventId===x.eventId
  if(!sameEvent)return false
  if(x.target==='team')return a.kind==='team'
  if(x.id.startsWith('stock:'))return a.kind==='tickets'
  if(x.id.startsWith('draft:')||x.id.startsWith('fill:'))return a.kind==='edit'
  return false
 })
 return candidates.filter(a=>!blocked(a)).slice(0,3)
}
