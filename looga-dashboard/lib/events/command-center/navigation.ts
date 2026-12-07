import type { Lifecycle } from '../types'
import type { CommandSnapshot } from './contracts'

export const spaces = [
  { id: 'overview', label: 'Vue d’ensemble', description: 'Synthèse et statistiques de l’événement.' },
  { id: 'information', label: 'Informations', description: 'Informations générales et aperçu public.' },
  { id: 'ticketing', label: 'Billetterie', description: 'Catégories, ventes et disponibilités.' },
  { id: 'participants', label: 'Participants', description: 'Réservations et acheteurs.' },
  { id: 'access', label: 'Contrôle d’accès', description: 'Entrées et équipe de contrôle.' },
] as const
export type Space = typeof spaces[number]['id']
export type AccessSpace = 'entries' | 'team'
export const accessSpaces = [{id:'entries',label:'Entrées'},{id:'team',label:'Équipe'}] as const
export const lifecycleContext: Record<Lifecycle,{label:string;initial:Space;note:string;readOnly:boolean}> = {
  draft: {label:'Brouillon',initial:'overview',note:'Reprise de la configuration. Publication et actions réelles non disponibles dans cette démonstration.',readOnly:false},
  upcoming: {label:'À venir',initial:'overview',note:'Préparation et pilotage de l’événement à venir.',readOnly:false},
  live: {label:'En cours',initial:'access',note:'Priorité au contrôle des entrées.',readOnly:false},
  past: {label:'Passé',initial:'overview',note:'Bilan et historique uniquement. Consultation seule.',readOnly:true},
  cancelled: {label:'Annulé',initial:'overview',note:'Dossier historique conservé. Consultation seule.',readOnly:true},
  unknown: {label:'Dates à vérifier',initial:'information',note:'Dates à vérifier avant toute analyse temporelle. Consultation seule.',readOnly:true},
}
export type NavigationScenario = {id:string;label:string} & (
  | {kind:'ready';title:string;lifecycle:Lifecycle;category:string;location:string;startsAt:string|null;endsAt:string|null;asOf:string}
  | {kind:'empty'|'unavailable'}
)
export function navigationScenario(id:string,label:string,snapshot:CommandSnapshot):NavigationScenario {
  return snapshot.kind==='ready'
    ? {id,label,kind:'ready',title:snapshot.event.title,lifecycle:snapshot.lifecycle,category:snapshot.event.category,location:snapshot.event.location,startsAt:snapshot.event.startsAt,endsAt:snapshot.event.endsAt,asOf:snapshot.asOf}
    : {id,label,kind:snapshot.kind}
}
export function nextTabIndex(current:number,count:number,key:string):number|null {
  if(!Number.isInteger(current)||!Number.isInteger(count)||count<1||current<0||current>=count)return null
  switch(key){
    case 'ArrowRight': return (current+1)%count
    case 'ArrowLeft': return (current+count-1)%count
    case 'Home': return 0
    case 'End': return count-1
    default: return null
  }
}

export const headerPrimary: Record<Lifecycle,{label:string;space:Space}> = {
  draft:{label:'Reprendre',space:'information'},
  upcoming:{label:'Gérer l’événement',space:'overview'},
  live:{label:'Suivre les entrées',space:'access'},
  past:{label:'Consulter le bilan',space:'overview'},
  cancelled:{label:'Consulter le dossier',space:'overview'},
  unknown:{label:'Vérifier les dates',space:'information'},
}
/** Navigation only. Any unlisted action remains unavailable until CC04.13. */
export function headerSecondaryTarget(state:Lifecycle,label:string):{space:Space;access?:AccessSpace}|null {
  if(state==='draft'&&label==='Prévisualiser')return {space:'information'}
  if(state==='upcoming'||state==='live'){
    if(label==='Billetterie')return {space:'ticketing'}
    if(label==='Agents')return {space:'access',access:'team'}
    if(label==='Consulter le bilan')return {space:'overview'}
    if(label==='Prévisualiser')return {space:'information'}
  }
  return null
}
const formatDate = new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'})
export function eventDateLabel(value:string|null|undefined):string {
  return value && Number.isFinite(Date.parse(value)) ? formatDate.format(new Date(value)) : 'À définir'
}
export function eventCategoryLabel(category:string):string {
  const labels:Record<string,string>={concert:'Concert',club:'Soirée & club',food:'Gastronomie'}
  return Object.prototype.hasOwnProperty.call(labels,category)?labels[category]:(category.trim()||'Catégorie à définir')
}
