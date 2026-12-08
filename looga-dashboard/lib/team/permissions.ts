import type {State} from './contracts'
import {agent,event,operational} from './selectors'
export function canScan(s:State,id:string,eventId:string,session:boolean,role:string,offlineMinutes?:number):boolean{
 return session&&role==='staff'&&agent(s,id)?.active===true&&operational(event(s,eventId))&&s.assignments.some(a=>a.agent===id&&a.event===eventId&&a.enabled)&&(offlineMinutes===undefined||offlineMinutes>=0&&offlineMinutes<15)
}
export const canMutate=(s:State)=>!['ET14','ET15','ET17','ET18','ET19'].includes(s.scenario)
export const organizerPermission=(s:State,role:string,org:string)=>role==='organizer'&&org===s.org&&canMutate(s)
