type ContactKind = 'email' | 'phone'
export function accountInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]?.toUpperCase()).join('') || '•'
}
export function accountContact(profile: unknown, auth: unknown, confirmed: unknown, kind: ContactKind, profileAvailable = true) {
  const clean=(value:unknown)=>typeof value==='string'?value.trim():''
  const value=clean(profile)||clean(auth)
  if(!value)return {value:'',status:profileAvailable?'':'Vérification indisponible'}
  const normalize=(v:string)=>kind==='email'?v.toLowerCase():v.replace(/\D/g,'')
  const actual=normalize(clean(auth))
  const matches=!!actual&&normalize(value)===actual
  if(!actual)return {value,status:'Vérification indisponible'}
  if(!matches)return {value,status:'Non vérifié'}
  return {value,status:typeof confirmed==='string'&&Number.isFinite(Date.parse(confirmed))?'Vérifié':confirmed===null?'Non vérifié':'Vérification indisponible'}
}
export function accountProviders(providers: unknown, provider: unknown): string[] {
  const values=Array.isArray(providers)?providers:typeof provider==='string'?[provider]:[]
  const labels:Record<string,string>={email:'E-mail',phone:'Téléphone',google:'Google',apple:'Apple',facebook:'Facebook',github:'GitHub'}
  return [...new Set(values.filter((v):v is string=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(labels,v)).map(v=>labels[v]))]
}
