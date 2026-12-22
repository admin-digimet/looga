import { STUDIO_BUCKET, type StudioContent, type StudioView, studioPaths } from '../../../packages/event-studio'
import { createClient } from '@/lib/supabase/server'
import { isStudioPath } from '../../../packages/event-studio'

// Sign covers in one request using the organizer's session, including drafts.
export async function readStudioCovers<T extends {id:string;image_url?:string|null;studio_content?:unknown}>(rows:T[]):Promise<T[]> {
  const paths=new Map<string,string>()
  for(const row of rows){
    const path=(row.studio_content as StudioContent|null|undefined)?.coverPath
    if(isStudioPath(path,row.id))paths.set(row.id,path)
  }
  if(!paths.size)return rows
  const client=await createClient()
  const {data,error}=await client.storage.from(STUDIO_BUCKET).createSignedUrls([...paths.values()],3600)
  if(error||!data)return rows
  const urls=new Map(data.filter(r=>!r.error&&r.signedUrl).map(r=>[r.path,r.signedUrl]))
  return rows.map(row=>({...row,image_url:urls.get(paths.get(row.id)||'')||row.image_url}))
}

export async function readStudioView(content:StudioContent|null|undefined):Promise<StudioView|undefined> {
  if(!content) return undefined
  const paths=studioPaths(content)
  const client=await createClient()
  const {data,error}=paths.length ? await client.storage.from(STUDIO_BUCKET).createSignedUrls(paths,3600) : {data:[],error:null}
  if(error || data?.some(r=>r.error || !r.signedUrl)) throw new Error('Médias du brouillon indisponibles.')
  const urls=new Map((data||[]).map(r=>[r.path,r.signedUrl]))
  return {
    coverPath:content.coverPath,coverUrl:content.coverPath?urls.get(content.coverPath):undefined,
    gallery:content.gallery.map(p=>({...p,src:urls.get(p.path)||''})),
    artists:content.artists.map(a=>({...a,image:a.portraitPath?urls.get(a.portraitPath):undefined})),
    activities:content.activities,schedule:content.schedule,
  }
}
