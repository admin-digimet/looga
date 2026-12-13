import {categoryValue,type CatalogCategory} from './category-catalog'
import {normalizeCity,type CatalogCity} from './city-catalog'
export interface VisitorPreferences {enabled:boolean;categories:CatalogCategory[];cities:CatalogCity[];useFavorites:boolean;usePurchases:boolean}
export const defaultPreferences=():VisitorPreferences=>({enabled:true,categories:[],cities:[],useFavorites:false,usePurchases:false})
export function normalizePreferences(value:unknown):VisitorPreferences {
 const v=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{}
 return {enabled:v.enabled!==false,categories:[...new Set((Array.isArray(v.categories)?v.categories:[]).map(categoryValue).filter((x):x is CatalogCategory=>!!x))],cities:[...new Set((Array.isArray(v.cities)?v.cities:[]).map(normalizeCity).filter((x):x is CatalogCity=>!!x))],useFavorites:v.useFavorites===true,usePurchases:v.usePurchases===true}
}
export function preferenceKey(accountId:string):string {if(!accountId.trim())throw Error('Account required');return 'looga_recommendation_v1:account:'+encodeURIComponent(accountId)}
export function decodePreferences(raw:string|null|undefined):VisitorPreferences {try{return normalizePreferences(raw?JSON.parse(raw):null)}catch{return defaultPreferences()}}
