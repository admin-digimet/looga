'use client'
import imageCompression from 'browser-image-compression'
import { createClient } from '@/lib/supabase/client'
import { STUDIO_BUCKET, type StudioContent, type StudioView } from '../../../packages/event-studio'

export async function uploadStudioImage(eventId:string, source:Blob):Promise<string> {
  if (!['image/jpeg','image/png','image/webp'].includes(source.type) || !source.size || source.size>5*1024*1024)
    throw new Error('Image invalide : JPEG, PNG ou WebP, 5 Mo maximum.')
  const image=await imageCompression(source as File,{maxSizeMB:1,maxWidthOrHeight:1600,useWebWorker:true,fileType:'image/webp'})
  if(image.type!=='image/webp') throw new Error('Conversion WebP impossible.')
  const client=createClient()
  const {data:{user}}=await client.auth.getUser()
  if(!user) throw new Error('Session expirée.')
  const path=eventId+'/'+crypto.randomUUID()+'.webp'
  const {error}=await client.storage.from(STUDIO_BUCKET).upload(path,image,{contentType:'image/webp',upsert:false})
  if(error) throw new Error('Téléversement impossible. Réessaie.')
  return path
}

export async function buildStudioContent(eventId:string,view:StudioView):Promise<StudioContent> {
  const gallery:StudioContent['gallery']=[]
  for(const p of view.gallery) {
    const path=p.path || (p.file ? await uploadStudioImage(eventId,p.file) : '')
    if(!path) throw new Error('Photo de galerie indisponible.')
    gallery.push({id:p.id,path,...(p.caption?{caption:p.caption}:{}),...(p.year?{year:p.year}:{})})
  }
  const artists:StudioContent['artists']=[]
  for(const a of view.artists) {
    let portraitPath=a.portraitPath
    if(!portraitPath && a.image?.startsWith('data:image/')) {
      const blob=await (await fetch(a.image)).blob()
      portraitPath=await uploadStudioImage(eventId,blob)
    }
    artists.push({id:a.id,name:a.name,role:a.role,bio:a.bio,social:a.social,headliner:a.headliner,kind:a.kind,portraitPath})
  }
  const s=view.schedule
  const schedule={kind:s.kind,days:s.days,doors:s.doors,end:s.end,nextDay:s.nextDay}
  return {version:1,coverPath:view.coverPath,gallery,artists,activities:view.activities,schedule}
}
