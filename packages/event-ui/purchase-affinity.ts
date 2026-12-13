import {categoryValue,type CatalogCategory} from './category-catalog'
export interface PurchaseSignalRow {event_id:string;status:string;event?:{category?:unknown}|null}
export function purchaseAffinity(rows:readonly PurchaseSignalRow[],consent:boolean){
 const owned=new Set<string>(),categories=new Map<string,CatalogCategory>()
 for(const row of rows){if(!row.event_id||!['valid','used'].includes(row.status))continue
 owned.add(row.event_id)
 const category=categoryValue(row.event?.category)
 if(consent&&category)categories.set(row.event_id,category)
 }
 return {ownedEventIds:[...owned],purchaseCategories:[...categories.values()]}
}
