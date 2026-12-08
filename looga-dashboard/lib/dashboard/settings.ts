export const organizationSections = ['Organisation','Personnalisation','Localisation','Présence en ligne','Vérification','Préférences'] as const
export const accountSections = ['Informations personnelles','Coordonnées','Sécurité','Confidentialité','Gestion du compte'] as const
export type FieldState = 'complete'|'missing'|'unknown'
export function profileCompletion(name: string, logo: string|null) {
  const fields: {label:string;state:FieldState;section:number}[] = [
    {label:'Nom public',state:name.trim()?'complete':'missing',section:0},
    {label:'Logo',state:logo?'complete':'missing',section:1},
    {label:'Type d’organisateur',state:'unknown',section:0},
    {label:'Pays et ville',state:'unknown',section:2},
    {label:'Description',state:'unknown',section:0},
  ]
  const minimum=fields.filter(f=>f.state==='complete').length*20
  const maximum=minimum+fields.filter(f=>f.state==='unknown').length*20
  return {fields,minimum,maximum}
}
