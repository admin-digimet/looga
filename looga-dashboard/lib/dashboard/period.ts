import type {Snapshot} from '../wallet/ledger'
export const periods=['7J','30J','90J','Année','Tout'] as const
export type Period=typeof periods[number]
type Ticket={quantity:number;total_price:number;purchased_at:string}
const day=86400000
export function analysis(rows:Ticket[],ledger:Snapshot|null,period:Period,now:number){
 // Abidjan uses UTC throughout the year. Align calendar boundaries before bucketing.
 const today=Date.parse(new Intl.DateTimeFormat('sv-SE',{timeZone:'Africa/Abidjan'}).format(now)+'T00:00:00Z')
 const year=new Date(today).getUTCFullYear()
 const annual=period==='Année',all=period==='Tout'
 const span=parseInt(period)*day
 const start=all?0:annual?Date.UTC(year,0):today+day-span
 const prior=all?0:annual?Date.UTC(year-1,0):start-span
 const d=new Date(now)
 const end=annual?Date.UTC(year-1,d.getUTCMonth(),Math.min(d.getUTCDate(),new Date(Date.UTC(year-1,d.getUTCMonth()+1,0)).getUTCDate()))+now-today:start-1
 const group=(t:number)=>all?new Date(t).getUTCFullYear():annual?new Date(t).getUTCMonth():Math.floor((t-(t>=start?start:prior))/day)
 const totals=()=>({tickets:0,paid:0,gross:0,net:0 as number|null})
 const buckets=new Map<number,{current:ReturnType<typeof totals>,previous:ReturnType<typeof totals>}>()
 function bucket(i:number){
  if(!buckets.has(i))buckets.set(i,{current:totals(),previous:totals()})
  return buckets.get(i)!
 }
 if(!all)for(let i=0;i<=group(now);i++)bucket(i)
 const current=totals(),previous=totals()
 function targets(date:string){
  const t=Date.parse(date)
  if(!Number.isFinite(t)||t>now)throw Error('Date inconnue')
  if(t<prior||t>now||(t<start&&t>end))return []
  const key=t>=start?'current':'previous'
  return [key==='current'?current:previous,bucket(group(t))[key]]
 }
 for(const t of rows){
  if(!Number.isSafeInteger(t.quantity)||t.quantity<=0||!Number.isSafeInteger(t.total_price)||t.total_price<0)throw Error('Vente invalide')
  for(const v of targets(t.purchased_at)){
   v.tickets+=t.quantity
   if(t.total_price)v.paid+=t.quantity
   v.gross+=t.total_price
   if(!Number.isSafeInteger(v.gross))throw Error('Montant invalide')
  }
 }
 if(!ledger||ledger.anomaly||ledger.summary.gross===null)current.net=previous.net=null
 else for(const e of ledger.entries){
  if(e.type==='Reversement')continue
  for(const v of targets(e.date))v.net=v.net===null||e.net===null?null:v.net+e.net
 }
 if(all&&!buckets.size)bucket(year)
 const series=[...buckets].sort(([a],[b])=>a-b).map(([i,v])=>({
  label:all?String(i):new Date(annual?Date.UTC(year,i):start+i*day).toLocaleDateString('fr-FR',{timeZone:'Africa/Abidjan',month:'short',day:annual?undefined:'numeric'}),...v}))
 return {current,previous:all?null:previous,series}
}
export type Analysis=ReturnType<typeof analysis>
export function variation(a:number,b:number){
 if(!b)return a?'Variation non calculable (base nulle)':'Aucune variation'
 return new Intl.NumberFormat('fr-FR',{style:'percent',signDisplay:'exceptZero',maximumFractionDigits:1}).format((a-b)/Math.abs(b))
}
