import { isStudioPath, STUDIO_BUCKET, type StudioContent } from '../../../packages/event-studio'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants'

// Older databases remain readable while ORG09 is awaiting their migration.
export async function fetchEventRows(url:string,init:RequestInit):Promise<Response> {
  const response=await fetch(url,init)
  if(response.ok || ![400,404].includes(response.status)) return response
  const error=await response.clone().json().catch(()=>null)
  if(!error || !['42703','PGRST204'].includes(error.code) || !String(error.message).includes('studio_content')) return response
  const fallback=new URL(url)
  const select=fallback.searchParams.get('select')
  if(!select)return response
  fallback.searchParams.set('select',select.replace('studio_content,',''))
  return fetch(fallback.toString(),init)
}

// Signed URLs are short lived and obtained with the public session. Storage
// RLS permits signing only media referenced by a published event.
export async function hydrateEventStudios(rows:any[],full=false):Promise<any[]> {
  const paths=new Set<string>()
  for(const row of rows) {
    const s=row?.studio_content as StudioContent|undefined
    if(!s||s.version!==1)continue
    if(isStudioPath(s.coverPath,row.id))paths.add(s.coverPath)
    if(full){
      if(Array.isArray(s.gallery))for(const p of s.gallery)if(isStudioPath(p?.path,row.id))paths.add(p.path)
      if(Array.isArray(s.artists))for(const a of s.artists)if(isStudioPath(a?.portraitPath,row.id))paths.add(a.portraitPath)
    }
  }
  const urls=new Map<string,string>()
  if(paths.size)try{
    const res=await fetch(SUPABASE_URL+'/storage/v1/object/sign/'+STUDIO_BUCKET,{
      method:'POST',cache:'no-store',headers:{apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+SUPABASE_ANON_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({paths:[...paths],expiresIn:3600}),
    })
    const signed=await res.json()
    if(res.ok&&Array.isArray(signed))for(const entry of signed){
      const value=entry.signedURL||entry.signedUrl
      if(typeof entry.path==='string'&&typeof value==='string'&&value.startsWith('/object/sign/'))
        urls.set(entry.path,SUPABASE_URL+'/storage/v1'+value)
    }
  }catch{/* Keep the remaining event information available. */}
  return rows.map(row=>{
    const s=row?.studio_content as StudioContent|undefined
    if(!s||s.version!==1)return row
    const artists=full&&Array.isArray(s.artists)?s.artists.filter(a=>typeof a?.id==='string'&&typeof a?.name==='string')
      .map(a=>({...a,image:a.portraitPath?urls.get(a.portraitPath):undefined})):undefined
    const gallery=full&&Array.isArray(s.gallery)?s.gallery.filter(p=>urls.has(p?.path))
      .map(p=>({...p,src:urls.get(p.path)!})):undefined
    const program=full&&Array.isArray(s.activities)?s.activities.filter(a=>typeof a?.name==='string'&&Array.isArray(a.artistIds)):undefined
    return {...row,__studio:{coverUrl:s.coverPath?urls.get(s.coverPath):undefined,artists,gallery,program,schedule:s.schedule}}
  })
}
