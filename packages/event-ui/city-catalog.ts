export const COUNTRY = 'Côte d’Ivoire'
export const CITIES = ['Abidjan','Assinie','Grand-Bassam']
export type CatalogCity = 'Abidjan' | 'Assinie' | 'Grand-Bassam'
export const cityKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase().trim()
export function normalizeCity(value: unknown): CatalogCity | '' {
 if (typeof value !== 'string') return ''
 const key = cityKey(value).replace(/\s+/g,'-')
 return (CITIES.find(c => cityKey(c) === key) as CatalogCity | undefined) ?? ''
}
export function splitExistingLocation(address:string){
 const parts=address.split(',').map(p=>p.trim()).filter(Boolean)
 const country=parts.length>0&&cityKey(parts[parts.length-1])===cityKey(COUNTRY)
 const candidate=country?parts[parts.length-2]:parts[parts.length-1]
 const city=normalizeCity(candidate)
 return city?{city,address:parts.slice(0,country?-2:-1).join(', ')}:{city:'',address}
}
