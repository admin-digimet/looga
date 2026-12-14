import type { SupabaseClient } from '@supabase/supabase-js'

export type LiveSale = { id:string; user_id:string|null; reservation_id:string|null; purchased_at:string|null; quantity:number; total_price:number; ticket_type_id:string }
export type LiveSales = { rows:LiveSale[]; sold:number; gross:number; byType:Map<string,{sold:number;gross:number}> }

// Stable UUID cursor. Counts detect drift, but independent reads do not share a snapshot.
export async function readEventRows<T extends {id:string}>(query:(cursor?:string)=>PromiseLike<{data:T[]|null;error:unknown;count?:number|null}>){
  const rows:T[]=[]
  const ids=new Set<string>()
  let expected:number|undefined
  try {
    for(;;){
      const {data,error,count}=await query(rows.at(-1)?.id)
      if(error||!data)return null
      if(count!=null){
        expected??=count
        if(count!==expected-rows.length)return null
      }
      for(const row of data){
        if(typeof row.id!=='string'||!row.id.trim()||ids.has(row.id))return null
        ids.add(row.id)
        rows.push(row)
      }
      if(expected!==undefined){
        if(rows.length===expected)return rows
        if(!data.length||rows.length>expected)return null
      }else if(data.length<1000)return rows
    }
  }catch{return null}
}

export type Control={id:string;status:string;scanned_at:string|null}
export function loadControls(db:SupabaseClient,eventId:string){
  return readEventRows<Control>(cursor=>{
    const q=db.from('ticket_scans').select('id,status,scanned_at',{count:'exact'}).eq('event_id',eventId).order('id')
    return (cursor?q.gt('id',cursor):q).range(0,999)
  })
}

export async function loadLiveSales(db:SupabaseClient,eventId:string):Promise<LiveSales|null>{
  const rows=await readEventRows<LiveSale>(cursor=>{
    const q=db.from('tickets').select('id,user_id,reservation_id,purchased_at,quantity,total_price,ticket_type_id',{count:'exact'})
      .eq('event_id',eventId).in('status',['valid','used']).order('id')
    const from=0
    return (cursor?q.gt('id',cursor):q).range(from,from+999)
  })
  if(!rows)return null
  const byType=new Map<string,{sold:number;gross:number}>();let sold=0,gross=0
  for(const row of rows){
    if(!Number.isSafeInteger(row.quantity)||row.quantity<=0||!Number.isSafeInteger(row.total_price)||row.total_price<0||!row.ticket_type_id||typeof row.ticket_type_id!=='string')return null
    sold+=row.quantity;gross+=row.total_price
    if(!Number.isSafeInteger(sold)||!Number.isSafeInteger(gross))return null
    const category=byType.get(row.ticket_type_id)??{sold:0,gross:0}
    category.sold+=row.quantity;category.gross+=row.total_price
    if(!Number.isSafeInteger(category.sold)||!Number.isSafeInteger(category.gross))return null
    byType.set(row.ticket_type_id,category)
  }
  return {rows,sold,gross,byType}
}

export function loadCategories(db:SupabaseClient,eventId:string){
  return readEventRows<{id:string;name:string;price:number;stock_total:number;stock_remaining:number;is_active:boolean}>(cursor=>{
    const q=db.from('ticket_types').select('id,name,price,stock_total,stock_remaining,is_active',{count:'exact'}).eq('event_id',eventId).order('id')
    return (cursor?q.gt('id',cursor):q).range(0,999)
  })
}
