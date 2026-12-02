import type {Dataset,DemoEvent} from './types'
import {eventMetrics,admissions,confirmed} from './metrics'
import {salesSeries} from './analytics'
import {lifecycle} from './lifecycle'
export type StatsPeriod='7d'|'30d'|'all'
export function statisticsModel(d:Dataset,e:DemoEvent,period:StatsPeriod){
 const end=Date.parse(d.asOf),state=lifecycle(e,d.asOf),metrics=eventMetrics(d,e.id)
 const rows=confirmed(d,e.id)
 const scans=d.scans.filter(s=>s.eventId===e.id&&Number.isFinite(Date.parse(s.at))&&Date.parse(s.at)<=end)
 const today=new Date(end).toISOString().slice(0,10)
 const midnight=Date.parse(today+'T00:00:00Z')
 const first=Math.min(midnight,...rows.map(r=>Date.parse(r.confirmedAt)),...scans.map(s=>Date.parse(s.at)))
 const start=period==='all'?Math.max(Date.parse(new Date(first).toISOString().slice(0,10)+'T00:00:00Z'),midnight-3659*86400000):midnight-(period==='7d'?6:29)*86400000
 const sales=salesSeries(d,e.id,new Date(start).toISOString(),d.asOf)
 const map=new Map(sales.map(s=>[s.day,s]))
 const days=[]
 let prior=admissions({...d,asOf:new Date(start-1).toISOString()},e.id).entered
 for(let t=start;t<=midnight;t+=86400000){
 const day=new Date(t).toISOString().slice(0,10),s=map.get(day),cut=Math.min(t+86400000-1,end)
 const cumulative=admissions({...d,asOf:new Date(cut).toISOString()},e.id).entered
 days.push({day,reserved:s?.reserved??0,gross:s?.gross??0,net:s?.net??0,entered:Math.max(0,cumulative-prior),cumulative})
 prior=cumulative
 }
 return {state,metrics,days,period,hasSales:rows.length>0,hasScans:scans.length>0,limited:period==='all'&&first<start,totals:days.reduce((a,b)=>({reserved:a.reserved+b.reserved,gross:a.gross+b.gross,net:a.net+b.net,entered:a.entered+b.entered}),{reserved:0,gross:0,net:0,entered:0})}
}
