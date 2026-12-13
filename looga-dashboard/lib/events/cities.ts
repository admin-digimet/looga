export const COUNTRY = 'Côte d’Ivoire'
export const CITIES = ['Abidjan','Assinie','Grand-Bassam']
export const cityKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase().trim()
export function splitExistingLocation(address:string){
 const parts=address.split(',').map(p=>p.trim()).filter(Boolean)
 const country=parts.length>0&&cityKey(parts[parts.length-1])===cityKey(COUNTRY)
 const candidate=country?parts[parts.length-2]:parts[parts.length-1]
 const normalized=cityKey(candidate||'').replace(/\s+/g,'-')
 const city=CITIES.find(c=>cityKey(c)===normalized)
 return city?{city,address:parts.slice(0,country?-2:-1).join(', ')}:{city:'',address}
}
