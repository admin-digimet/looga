import type {Dataset,DemoEvent,Lifecycle} from './types'
import {lifecycle,configurationProgress} from './lifecycle'
import {eventMetrics} from './metrics'
export const spaces=['Vue d’ensemble','Billetterie','Participants','Entrées','Équipe','Statistiques'] as const
export type Space=typeof spaces[number]
export const initialSpace=(state:Lifecycle):Space=>state==='live'?'Entrées':'Vue d’ensemble'
export const stateLabels:Record<Lifecycle,string>={draft:'Brouillon',upcoming:'À venir',live:'En cours',past:'Passé',cancelled:'Annulé',unknown:'Dates à vérifier'}
const number=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const pct=(v:number|null)=>v===null?'Indisponible':number.format(v)+' %'
export function commandModel(data:Dataset,event:DemoEvent){
 const state=lifecycle(event,data.asOf),m=eventMetrics(data,event.id)
 const money=number.format(m.net)+' FCFA'
 const items=state==='draft'?[{label:'Configuration',value:configurationProgress(event)+' / 4'}]:state==='unknown'?[]:state==='cancelled'?[{label:'Réservations historiques',value:number.format(m.reserved)}]:state==='live'?[{label:'Entrées validées',value:number.format(m.entered)},{label:'Taux d’entrée',value:pct(m.admissionRate)},{label:'Agents affectés',value:number.format(m.agents)}]:[{label:'Revenus nets estimés',value:money},{label:state==='past'?'Remplissage final':'Remplissage',value:pct(m.fill)},{label:state==='past'?'Entrées validées':'Configuration',value:state==='past'?number.format(m.entered):configurationProgress(event)+' / 4'}]
 return {state,items,readOnly:state==='cancelled'||state==='past',initialSpace:initialSpace(state)}
}
