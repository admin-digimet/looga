export const COUNTRY = 'Côte d’Ivoire'
export const CITIES = ['Abengourou','Abidjan','Aboisso','Adiaké','Adzopé','Agboville','Agnibilékrou','Akoupé','Alépé','Anyama','Arrah','Bangolo','Béoumi','Biankouma','Bingerville','Bocanda','Bondoukou','Bongouanou','Bonoua','Bouaflé','Bouaké','Bouna','Boundiali','Dabakala','Dabou','Daloa','Danané','Daoukro','Dimbokro','Divo','Duékoué','Ferkessédougou','Fresco','Gagnoa','Grand-Bassam','Grand-Lahou','Guiglo','Issia','Jacqueville','Katiola','Korhogo','Kouassi-Kouassikro','Lakota','Man','Mankono','Minignan','Niakaramandougou','Odienné','Oumé','Prikro','Sakassou','San-Pédro','Sassandra','Séguéla','Sinfra','Sipilou','Soubré','Tabou','Tanda','Tengréla','Tiassalé','Tiapoum','Touba','Toulepleu','Toumodi','Vavoua','Yamoussoukro','Zuénoula'].sort((a,b)=>a.localeCompare(b,'fr'))
export const cityKey=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘]/g,"'").toLowerCase().trim()
export function splitExistingLocation(address:string){
 const parts=address.split(',').map(p=>p.trim()).filter(Boolean)
 const country=parts.length>0&&cityKey(parts[parts.length-1])===cityKey(COUNTRY)
 const candidate=country?parts[parts.length-2]:parts[parts.length-1]
 const city=CITIES.find(c=>cityKey(c)===cityKey(candidate||''))
 return city?{city,address:parts.slice(0,country?-2:-1).join(', ')}:{city:'',address}
}
