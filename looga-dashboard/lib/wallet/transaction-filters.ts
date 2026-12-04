import type { JournalDay, JournalRow, JournalView, TransactionType, TransactionStatus } from './transactions'
import { TRANSACTION_TYPES, TRANSACTION_STATUSES, transactionLabels, transactionStatuses } from './transactions'
import { isWalletTimestamp } from './validation'

export type JournalPeriod = 'all'|'7'|'30'|'month'|'custom'
export type JournalSort = 'recent'|'old'|'high'|'low'
export type JournalFilters = {
  search:string; type:TransactionType|'all'; status:TransactionStatus|'all';
  direction:'all'|'in'|'out'; period:JournalPeriod; from:string; to:string; sort:JournalSort; size:10|20|50
}
export const defaultJournalFilters = (): JournalFilters => ({
  search:'',type:'all',status:'all',direction:'all',period:'all',from:'',to:'',sort:'recent',size:10
})
export type JournalPage = {
  state:'ready'|'invalid-period'|'invalid-filters'|'unavailable';
  rows:JournalRow[]; days:JournalDay[]; total:number; matched:number; page:number; pages:number;
  first:number; last:number; chronological:boolean
}
export const normalizeSearch = (s:string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()
export function activeJournalFilters(f:JournalFilters) {
  return Number(!!f.search.trim())+Number(f.type!=='all')+Number(f.status!=='all')+Number(f.direction!=='all')+Number(f.period!=='all')
}
function dayOf(value:string) {
  return new Date(value).toISOString().slice(0,10)
}
const validDay=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&isWalletTimestamp(v+'T00:00:00Z')
export function journalBounds(f:JournalFilters, fetchedAt:string): {from:string;to:string}|null {
  if(!isWalletTimestamp(fetchedAt))return null
  const end=dayOf(fetchedAt)
  if(!validDay(end))return null
  if(f.period==='all')return {from:'',to:end}
  if(f.period==='month')return {from:end.slice(0,7)+'-01',to:end}
  if(f.period==='7'||f.period==='30'){
    const start=new Date(end+'T00:00:00Z')
    start.setUTCDate(start.getUTCDate()-Number(f.period)+1)
    const from=dayOf(start.toISOString())
    return validDay(from)?{from,to:end}:null
  }
  if(f.period!=='custom')return null
  if((f.from&&(!validDay(f.from)||f.from>end))||(f.to&&(!validDay(f.to)||f.to>end))||(f.from&&f.to&&f.from>f.to))return null
  return {from:f.from,to:f.to||end}
}
const keyOrder=(a:JournalRow,b:JournalRow)=>a.key<b.key?-1:a.key>b.key?1:0
const recent=(a:JournalRow,b:JournalRow)=>Date.parse(b.occurredAt)-Date.parse(a.occurredAt)||keyOrder(a,b)
function matchesSearch(r:JournalRow,q:string) {
  if(!q)return true
  // Whole numeric amounts, optionally grouped using spaces and followed by FCFA.
  const numeric=q.replace(/\s*fcfa$/,'').replace(/\s/g,'')
  if(/^\d+$/.test(numeric))return String(r.amount)===numeric.replace(/^0+(?=\d)/,'')
  const words=normalizeSearch([transactionLabels[r.type],transactionStatuses[r.status],r.direction==='in'?'Entrée':'Sortie',String(r.amount),r.amount.toLocaleString('fr-FR')+' FCFA'].join(' '))
  return q.split(' ').every(word=>words.includes(word))
}
function blank(state:JournalPage['state'],total=0):JournalPage {
  return {state,rows:[],days:[],total,matched:0,page:1,pages:1,first:0,last:0,chronological:true}
}
/** Accept only the already-authorized and validated projection, never raw snapshot records. */
export function filterJournal(view:JournalView, f:JournalFilters, fetchedAt:string, requestedPage=1):JournalPage {
  if(!('days' in view))return blank('unavailable')
  if(typeof f.search!=='string'||f.search.length>160||
      (f.type!=='all'&&!TRANSACTION_TYPES.includes(f.type))||
      (f.status!=='all'&&!TRANSACTION_STATUSES.includes(f.status))||
      !['all','in','out'].includes(f.direction)||!['all','7','30','month','custom'].includes(f.period)||
      !['recent','old','high','low'].includes(f.sort)||![10,20,50].includes(f.size)||
      typeof f.from!=='string'||typeof f.to!=='string')return blank('invalid-filters',view.count)
  const bounds=journalBounds(f,fetchedAt)
  if(!bounds)return blank('invalid-period',view.count)
  const q=normalizeSearch(f.search)
  const matches=view.days.flatMap(d=>d.rows).filter(r=>{
    const date=dayOf(r.occurredAt)
    return (!bounds.from||date>=bounds.from)&&date<=bounds.to&&
      (f.type==='all'||r.type===f.type)&&(f.status==='all'||r.status===f.status)&&
      (f.direction==='all'||r.direction===f.direction)&&matchesSearch(r,q)
  })
  matches.sort((a,b)=>f.sort==='old'?Date.parse(a.occurredAt)-Date.parse(b.occurredAt)||keyOrder(a,b):
    f.sort==='high'?b.amount-a.amount||recent(a,b):f.sort==='low'?a.amount-b.amount||recent(a,b):recent(a,b))
  const pages=Math.max(1,Math.ceil(matches.length/f.size))
  const page=Math.min(pages,Math.max(1,Number.isSafeInteger(requestedPage)?requestedPage:1))
  const offset=(page-1)*f.size
  const rows=matches.slice(offset,offset+f.size)
  const chronological=f.sort==='recent'||f.sort==='old'
  const groups=new Map<string,JournalRow[]>()
  if(chronological)for(const row of rows){
    const date=dayOf(row.occurredAt)
    const group=groups.get(date)??[];group.push(row);groups.set(date,group)
  }
  return {state:'ready',rows,days:Array.from(groups,([date,rows])=>({date,rows})),total:view.count,matched:matches.length,page,pages,first:rows.length?offset+1:0,last:offset+rows.length,chronological}
}
export function journalPageNumbers(page:number,pages:number):number[]{
  return [...new Set([1,pages,page-1,page,page+1].filter(n=>n>=1&&n<=pages))].sort((a,b)=>a-b)
}
