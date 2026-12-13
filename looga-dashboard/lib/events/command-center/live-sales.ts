import type { SupabaseClient } from '@supabase/supabase-js'

export type LiveSale = { quantity:number; total_price:number; ticket_type_id:string }
export type LiveSales = { rows:LiveSale[]; sold:number; gross:number; byType:Map<string,{sold:number;gross:number}> }

/** Reads every confirmed reservation, beyond PostgREST's default row cap. */
export async function loadLiveSales(db:SupabaseClient,eventId:string):Promise<LiveSales|null>{
  const rows:LiveSale[]=[]
  for(let from=0;;from+=1000){
    const {data,error}=await db.from('tickets').select('quantity,total_price,ticket_type_id')
      .eq('event_id',eventId).in('status',['valid','used']).order('id').range(from,from+999)
    if(error||!data)return null
    rows.push(...data)
    if(data.length<1000)break
  }
  const byType=new Map<string,{sold:number;gross:number}>();let sold=0,gross=0
  for(const row of rows){
    if(!Number.isSafeInteger(row.quantity)||row.quantity<0||!Number.isSafeInteger(row.total_price)||row.total_price<0||typeof row.ticket_type_id!=='string')return null
    sold+=row.quantity;gross+=row.total_price
    if(!Number.isSafeInteger(sold)||!Number.isSafeInteger(gross))return null
    const category=byType.get(row.ticket_type_id)??{sold:0,gross:0}
    category.sold+=row.quantity;category.gross+=row.total_price
    if(!Number.isSafeInteger(category.sold)||!Number.isSafeInteger(category.gross))return null
    byType.set(row.ticket_type_id,category)
  }
  return {rows,sold,gross,byType}
}
