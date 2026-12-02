import type { Dataset } from './types'
import { confirmed, reservationMoney } from './metrics'
export function salesSeries(d:Dataset,eventId:string,from:string,to:string) {
 const start=Date.parse(from), end=Date.parse(to)
 if(!Number.isFinite(start)||!Number.isFinite(end)||start>end) throw new Error('Invalid interval')
 const rows=confirmed(d,eventId), buckets=new Map<string,{day:string;reserved:number;gross:number;fee:number;net:number}>()
 for(const r of rows){
  const t=Date.parse(r.confirmedAt);if(t<start||t>end)continue
  const day=new Date(t).toISOString().slice(0,10), b=buckets.get(day)??{day,reserved:0,gross:0,fee:0,net:0}, m=reservationMoney(r)
  b.reserved+=r.quantity;b.gross+=m.gross;b.fee+=m.fee;b.net+=m.net;buckets.set(day,b)
 }
 return [...buckets.values()].sort((a,b)=>a.day.localeCompare(b.day))
}
