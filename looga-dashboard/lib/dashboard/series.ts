import type { DashboardSnapshot, DashboardPeriod } from './model'
import { calculateKpis } from './kpis'
import { periodWindows } from './periods'
export type ChartMetric = 'net' | 'gross' | 'paidTickets'
const DAY=86400000
export function dashboardSeries(snapshot:DashboardSnapshot,period:DashboardPeriod,metric:ChartMetric){
 const {current,previous}=periodWindows(period,snapshot.asOf)
 const now=Date.parse(snapshot.asOf)
 const timestamps=snapshot.sales.filter(s=>s.status==='confirmed').map(s=>Date.parse(s.confirmedAt)).filter(t=>Number.isFinite(t)&&t<=now)
 const end=Math.min(current.end,now+1)
 const start=period==='all'?(timestamps.length?timestamps.reduce((a,t)=>Math.min(a,t),now):now):current.start
 const duration=end-start
 const target=period==='7d'?7:period==='30d'?30:period==='90d'?13:Math.min(24,Math.max(1,Math.ceil(duration/(30*DAY))))
 const count=Math.min(target,Math.max(1,duration))
 const offset=previous?current.start-previous.start:0
 const points=Array.from({length:count},(_,i)=>{
  const a=start+Math.floor(i*duration/count),z=start+Math.floor((i+1)*duration/count)
  const value=calculateKpis(snapshot,{start:a,end:z})[metric]
  return {start:a,end:z,current:value,previous:previous?calculateKpis(snapshot,{start:a-offset,end:z-offset})[metric]:null,previousStart:previous?a-offset:null,previousEnd:previous?z-offset:null}
 })
 return {points,hasComparison:previous!==null,hasValues:points.some(p=>p.current!==0||p.previous!==null&&p.previous!==0),bucketDays:duration/count/DAY}
}
