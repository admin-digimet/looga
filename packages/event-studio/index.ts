import { type ArtistProfile } from '../event-ui/event-artists'
import { type GalleryPhoto } from '../event-ui/event-gallery'
import { validActivity, type ProgramActivity } from '../event-ui/event-program'
import { localStamp, validDay, type ScheduleData } from '../event-ui/event-schedule'
import { getLegacyEventFields, parseInstant, toEventTimestamp } from '../event-time'

export const STUDIO_BUCKET = 'org09-event-media'
export type StudioPhoto = { id:string; path:string; caption?:string; year?:string }
export type StudioArtist = Omit<ArtistProfile,'image'|'links'> & { portraitPath?:string; image?:string }
export type StudioContent = {
  version:1; coverPath?:string; gallery:StudioPhoto[]; artists:Omit<StudioArtist,'image'>[];
  activities:ProgramActivity[]; schedule:ScheduleData
}
export type StudioView = {
  coverPath?:string; coverUrl?:string; gallery:(GalleryPhoto & {path?:string;file?:File})[];
  artists:StudioArtist[]; activities:ProgramActivity[]; schedule:ScheduleData
}
export const emptyStudio = ():StudioContent => ({version:1,gallery:[],artists:[],activities:[],schedule:{}})
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export function isStudioPath(path:unknown, eventId:string):path is string {
  if(typeof path!=='string') return false
  const parts=path.split('/')
  return parts.length===2 && parts[0]===eventId && uuid.test(parts[0]) &&
    parts[1].endsWith('.webp') && uuid.test(parts[1].slice(0,-5))
}
export function studioPaths(content:StudioContent):string[] {
  return [...new Set([content.coverPath,...content.gallery.map(p=>p.path),...content.artists.map(a=>a.portraitPath)].filter((p):p is string=>!!p))]
}
const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)
const text=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max
const optional=(v:unknown,max:number)=>v===undefined||text(v,max)
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k))
const unique=(rows:Record<string,unknown>[])=>rows.every(r=>text(r.id,80)&&!!r.id)&&new Set(rows.map(r=>r.id)).size===rows.length
const safeLink=(v:unknown)=>{if(v===undefined||v==='')return true;try{const u=new URL(String(v));return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}}

// Only these fields are stored. In particular, signed URLs and local previews
// never enter the public event record.
export function validateStudio(value:unknown,eventId:string, times:{start:unknown;end:unknown;zone:unknown},publish:boolean):string|null {
  if(!obj(value)||!keys(value,['version','coverPath','gallery','artists','activities','schedule'])||value.version!==1||!Array.isArray(value.gallery)||!Array.isArray(value.artists)||
     !Array.isArray(value.activities)||!obj(value.schedule)) return 'Contenu enrichi invalide.'
  const {gallery,artists,activities,schedule}=value
  if(gallery.length>10||artists.length>30||activities.length>200) return 'Trop d’éléments dans le programme.'
  if(value.coverPath!==undefined&&!isStudioPath(value.coverPath,eventId)) return 'Affiche invalide.'
  if(!gallery.every(p=>obj(p)&&keys(p,['id','path','caption','year'])&&isStudioPath(p.path,eventId)&&optional(p.caption,150)&&optional(p.year,4))||
     !unique(gallery)) return 'Galerie invalide.'
  if(!artists.every(a=>obj(a)&&keys(a,['id','name','role','bio','social','headliner','kind','portraitPath'])&&text(a.name,100)&&(!publish||!!a.name.trim())&&optional(a.role,100)&&
      optional(a.bio,1000)&&optional(a.social,500)&&safeLink(a.social)&&
      (a.kind===undefined||a.kind==='artist'||a.kind==='speaker')&&
      (a.headliner===undefined||typeof a.headliner==='boolean')&&
      (a.portraitPath===undefined||isStudioPath(a.portraitPath,eventId)))||!unique(artists))
    return 'Profil d’artiste ou d’intervenant invalide.'
  if(artists.filter(a=>a.headliner===true).length>1) return 'Une seule tête d’affiche est autorisée.'
  const ids=new Set(artists.map(a=>a.id))
  const start=parseInstant(times.start),end=parseInstant(times.end)
  if(start===null||typeof times.zone!=='string') return 'Dates de l’événement invalides.'
  const inRange=(date:string,time:string,plusDay=false)=>{
    let day=date
    if(plusDay){const d=localStamp(date,'00:00');if(!d)return false;d.setUTCDate(d.getUTCDate()+1);day=d.toISOString().slice(0,10)}
    const instant=parseInstant(toEventTimestamp(day,time,times.zone as string))
    return instant!==null&&instant>=start&&(end===null||instant<=end)
  }
  if(!activities.every(a=>{
    if(!obj(a)||!keys(a,['id','name','date','start','end','nextDay','stage','type','artistIds','description','change','previous'])||!text(a.name,150)||!text(a.date,10)||!text(a.start,8)||!optional(a.end,8)||
       (a.nextDay!==undefined&&typeof a.nextDay!=='boolean')||!optional(a.previous,150)||
       (a.change!==undefined&&!['new','time','stage','replacement','cancelled'].includes(String(a.change)))||
       !optional(a.stage,100)||!optional(a.type,100)||!optional(a.description,500)||
       !Array.isArray(a.artistIds)||!a.artistIds.every(id=>typeof id==='string'&&ids.has(id))||
       new Set(a.artistIds).size!==a.artistIds.length) return false
    const activity=a as unknown as ProgramActivity
    return (!publish||validActivity(activity))&&(!a.date||!a.start||inRange(a.date as string,a.start as string))&&
      (!a.end||!a.date||inRange(a.date as string,a.end as string,a.nextDay===true))
  })||!unique(activities)) return 'Activité invalide ou hors des dates de l’événement.'
  if(!keys(schedule,['kind','days','doors','end','nextDay'])||
     (schedule.kind!==undefined&&!['single','multi','recurring'].includes(String(schedule.kind)))) return 'Calendrier invalide.'
  if(!optional(schedule.doors,8)||!optional(schedule.end,8)||
     (schedule.nextDay!==undefined&&typeof schedule.nextDay!=='boolean')||
     (schedule.days!==undefined&&(!Array.isArray(schedule.days)||schedule.days.length>30||
      !schedule.days.every(d=>obj(d)&&keys(d,['date','start','doors','end','nextDay'])&&typeof d.date==='string'&&typeof d.start==='string'&&
       validDay(d as unknown as Parameters<typeof validDay>[0])&&inRange(d.date,d.start)&&
       (!d.end||inRange(d.date,String(d.end),d.nextDay===true)))))) return 'Journée invalide ou hors des dates de l’événement.'
  const first=getLegacyEventFields(String(times.start),String(times.zone))
  if(!first||!validDay({date:first.event_date,start:first.event_time.slice(0,5),
    doors:schedule.doors as string|undefined,end:schedule.end as string|undefined,nextDay:schedule.nextDay===true})||
    (schedule.end&&!inRange(first.event_date,String(schedule.end),schedule.nextDay===true)))
    return 'Horaires principaux invalides ou hors des dates de l’événement.'
  if(Array.isArray(schedule.days)&&new Set([first.event_date,...schedule.days.map(d=>d.date)]).size!==schedule.days.length+1)
    return 'Une journée est renseignée plusieurs fois.'
  return null
}
