export function validateOrganizationName(value:unknown):string|null{
  if(typeof value!=='string')return null
  const name=value.trim()
  return name.length>=2&&name.length<=120?name:null
}
export function validateLogoFile(type:string,size:number):string|null{
  if(!['image/jpeg','image/png','image/webp'].includes(type))return 'Choisis une image JPEG, PNG ou WebP.'
  if(!Number.isFinite(size)||size<=0||size>2*1024*1024)return 'Le logo doit faire au maximum 2 Mo.'
  return null
}
export function validateOrganizationPatch(body:unknown,storageBase:string,organizationId:string):{name?:string;logo_url?:string|null}|null{
  if(!body||typeof body!=='object'||Array.isArray(body))return null
  const input=body as Record<string,unknown>,keys=Object.keys(input)
  if(!keys.length||keys.some(k=>k!=='name'&&k!=='logo_url'))return null
  const patch:{name?:string;logo_url?:string|null}={}
  if('name' in input){const name=validateOrganizationName(input.name);if(!name)return null;patch.name=name}
  if('logo_url' in input){
    if(input.logo_url===null)patch.logo_url=null
    else {
      if(typeof input.logo_url!=='string'||!storageBase)return null
      try{
        const url=new URL(input.logo_url),base=new URL(storageBase)
        if(url.protocol!=='https:'||url.origin!==base.origin||url.username||url.password||url.hash||url.pathname!=='/storage/v1/object/public/avatars/org/'+organizationId+'/logo.webp')return null
        if(url.search&&!/^\?t=\d+$/.test(url.search))return null
        patch.logo_url=url.href
      }catch{return null}
    }
  }
  return patch
}
