import type { Dataset, DemoEvent } from './types'
import { lifecycle, priorityEvents } from './lifecycle'
import { listOverview, type EventScope } from './list-overview'
export type Sort = 'default'|'asc'|'desc'|'name'
export interface Filters { query:string; category:string; price:'all'|'free'|'paid'; from:string; to:string; sort:Sort }
export const EMPTY_FILTERS:Filters={query:'',category:'all',price:'all',from:'',to:'',sort:'default'}
export const PAGE_SIZE=20
export function parseScope(value:string|string[]|undefined):EventScope{
 return typeof value==='string'&&['upcoming','draft','past','live','cancelled','unknown'].includes(value)?value as EventScope:'all'
}
const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
const timestamp=(e:DemoEvent)=>Date.parse(e.startsAt??'')
export function filterList(data:Dataset,scope:EventScope,f:Filters,page:number){
 const overview=listOverview(data,scope)
 const dateError=Boolean(f.from&&f.to&&f.from>f.to)
 const rows=overview.visible.filter(e=>{
  if(dateError||!normalize(e.title).includes(normalize(f.query))||(f.category!=='all'&&e.category!==f.category))return false
  const types=data.ticketTypes.filter(t=>t.eventId===e.id&&t.capacity>0)
  if(f.price==='free'&&!types.some(t=>t.price===0))return false
  if(f.price==='paid'&&!types.some(t=>t.price>0))return false
  const day=Number.isFinite(timestamp(e))?new Date(timestamp(e)).toISOString().slice(0,10):''
  if((f.from||f.to)&&!day)return false
  return (!f.from||day>=f.from)&&(!f.to||day<=f.to)
 })
 const cmp=(a:DemoEvent,b:DemoEvent,desc:boolean)=>{
  const x=timestamp(a),y=timestamp(b)
  if(!Number.isFinite(x)||!Number.isFinite(y))return Number(!Number.isFinite(x))-Number(!Number.isFinite(y))
  return desc?y-x:x-y
 }
 const rank=(e:DemoEvent)=>({live:0,upcoming:1,draft:2,past:3,cancelled:4,unknown:5}[lifecycle(e,data.asOf)])
 rows.sort((a,b)=>(f.sort==='name'?a.title.localeCompare(b.title,'fr'):f.sort==='asc'?cmp(a,b,false):f.sort==='desc'?cmp(a,b,true):rank(a)-rank(b)||cmp(a,b,lifecycle(a,data.asOf)==='past'))||a.id.localeCompare(b.id))
 // Priority is pinned only in the default order; explicit sorting respects the requested order.
 const priority=f.sort==='default'?priorityEvents(rows,data.asOf)[0]??null:null
 const ordered=priority?[priority,...rows.filter(e=>e.id!==priority.id)]:rows
 const pageCount=Math.max(1,Math.ceil(ordered.length/PAGE_SIZE)), current=Math.min(pageCount,Math.max(1,Number.isFinite(page)?Math.floor(page):1))
 const visible=ordered.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE)
 const featured=current===1?priority:null
 return {...overview,visible,priority:featured,others:visible.filter(e=>e.id!==featured?.id),matched:ordered.length,page:current,pageCount,dateError}
}
