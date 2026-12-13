import { formatEventHours } from '../../../../packages/event-time'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import EventDeleteButton from '@/components/events/EventDeleteButton'
import type { Event } from '@/types'
import { stockMetrics, eventStart, choosePriority, realLifecycle } from '@/lib/events/real-list'
import './events-list.css'

const PAGE_SIZE=20
const money=(n:number)=>new Intl.NumberFormat('fr-FR').format(n)+' FCFA'
const number=(n:number)=>new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1}).format(n)
const statuses=[['all','Tous'],['upcoming','À venir'],['draft','Brouillons'],['past','Passés'],['published','Publiés'],['cancelled','Annulés']] as const
function Card({event,featured,now}:{event:Event;featured:boolean;now:number}){
 const m=stockMetrics(event),start=eventStart(event)
 const temporal=realLifecycle(event,now),upcoming=temporal==='upcoming'
 const days=upcoming?Math.ceil((start!-now)/86400000):null
 const label=upcoming?'À venir':temporal==='live'?'En cours':temporal==='past'?'Terminé':({published:'Publié',draft:'Brouillon',past:'Passé',cancelled:'Annulé'}[event.status]||'Statut à vérifier')
 return <article className={'real-event-card'+(featured?' real-featured':'')}>
  <div className="real-event-head">
   {event.image_url? /* eslint-disable-next-line @next/next/no-img-element */ <img src={event.image_url} alt="" className="real-poster"/>:<div className="real-poster real-placeholder" aria-hidden="true">◇</div>}
   <div className="real-identity"><div className="real-state"><span>{label}</span>{days!==null&&<span className="real-days">J−{days}</span>}</div><h3>{event.title}</h3><p>{start===null?event.event_date:new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:event.timezone??'Africa/Abidjan'}).format(start)}{formatEventHours(event)?' · '+formatEventHours(event):''}</p><p>{event.location_name}</p></div>
  </div>
  <div className="real-card-body">
   <div className="real-metrics">{m?<div><span>Places déduites du stock</span><strong>{number(m.allocated)} <small>/ {number(m.capacity)}</small></strong></div>:<div><span>Stock</span><strong>Non disponible</strong></div>}<div><span>Prix minimum</span><strong>{event.min_price>0?money(event.min_price):'Gratuit'}</strong></div></div>
   {m&&m.fill!==null&&<><div className="real-between"><span>Stock utilisé</span><strong>{number(m.fill)} %</strong></div><div className="real-progress" role="progressbar" aria-label="Stock utilisé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={m.fill}><i style={{width:m.fill+'%'}}/></div><p className={m.fill>=90?'real-alert':'real-note'}>{number(m.remaining)} places restantes{m.fill>=90?' · Stock bientôt épuisé':''}</p></>}
   <p className="real-note">{event.ticket_types?.length??0} type(s) de billets</p>
   <div className="real-actions"><Link className="real-manage" href={'/events/'+event.id}>Gérer l’événement →</Link><details><summary aria-label={'Plus d’actions pour '+event.title}>•••</summary><div className="real-menu"><Link href={'/events/'+event.id+'/edit'}>Modifier</Link><EventDeleteButton eventId={event.id}/></div></details></div>
  </div>
 </article>
}
export default async function EventsPage({searchParams}:{searchParams:Promise<{status?:string;page?:string;q?:string;category?:string;price?:string;sort?:string}>}){
 const params=await searchParams
 const status=statuses.some(s=>s[0]===params.status)?params.status!:'all'
 const q=(typeof params.q==='string'?params.q:'').trim().slice(0,100)
 const category=(typeof params.category==='string'?params.category:'').replace(/[^a-z_]/g,'').slice(0,40)
 const price=params.price==='free'||params.price==='paid'?params.price:'all'
 const sort=params.sort==='recent'?'recent':'recommended'
 const requested=Math.max(1,parseInt(params.page||'1',10)||1)
 const supabase=await createClient()
 const {data:{user}}=await supabase.auth.getUser()
 if(!user)redirect('/login')
 const {data:organizer,error:orgError}=await supabase.from('organizers').select('id').eq('user_id',user.id).single()
 const now=Date.now(),iso=new Date(now).toISOString(),today=iso.slice(0,10),time=iso.slice(11,19)
 const upcomingFilter='start_at.gt.'+iso+',and(start_at.is.null,or(event_date.gt.'+today+',and(event_date.eq.'+today+',event_time.gt.'+time+')))'
 const pastFilter='status.eq.past,and(status.eq.published,end_at.lte.'+iso+')'
 const countFor=async(s:string)=>{let query=supabase.from('events').select('id',{count:'exact',head:true}).eq('organizer_id',organizer!.id);if(s==='upcoming')query=query.eq('status','published').or(upcomingFilter);else if(s==='past')query=query.or(pastFilter);else if(s!=='all')query=query.eq('status',s);return await query}
 const href=(s=status,p=1)=>{const v=new URLSearchParams();if(s!=='all')v.set('status',s);if(q)v.set('q',q);if(category)v.set('category',category);if(price!=='all')v.set('price',price);if(sort!=='recommended')v.set('sort',sort);if(p>1)v.set('page',String(p));return '/events'+(v.size?'?'+v.toString():'')}
 if(orgError||!organizer)return <div className="real-events"><h1>Mes événements</h1><p role="alert">Impossible de charger ton compte organisateur.</p></div>
 const counts=await Promise.all(['upcoming','draft','past'].map(countFor))
 let query=supabase.from('events').select('*, ticket_types(*)',{count:'exact'}).eq('organizer_id',organizer.id)
 if(status==='upcoming')query=query.eq('status','published').or(upcomingFilter);else if(status==='past')query=query.or(pastFilter);else if(status!=='all')query=query.eq('status',status)
 if(q)query=query.ilike('title','%'+q.replace(/[%_\\]/g,'')+'%')
 if(category)query=query.eq('category',category)
 if(price==='free')query=query.eq('min_price',0);else if(price==='paid')query=query.gt('min_price',0)
 const {data,error,count}=await query.order('event_date',{ascending:sort==='recommended'}).order('event_time',{ascending:sort==='recommended'}).order('id').range((requested-1)*PAGE_SIZE,requested*PAGE_SIZE-1)
 const events=(data??[]) as Event[],pages=Math.max(1,Math.ceil((count??0)/PAGE_SIZE))
 if(!error&&requested>pages)redirect(href(status,pages))
 const priority=sort==='recommended'&&requested===1?choosePriority(events,now):null
 const others=events.filter(e=>e.id!==priority?.id)
 return <div className="real-events">
  <header className="real-hero"><div><span>LOOGA PRO</span><h1>Mes événements</h1><p>Gère et suis tes événements.</p></div><Link className="real-create" href="/events/new">+ Créer un événement</Link></header>
  <div className="real-counts">{[['upcoming','À venir','▣'],['draft','Brouillons','▤'],['past','Passés','✓']].map(([s,label,icon],i)=><Link key={s} href={href(status===s?'all':s)} aria-current={status===s?'page':undefined}><i aria-hidden="true">{icon}</i><div><strong>{counts[i].error?'—':counts[i].count??0}</strong><span>{label}</span></div></Link>)}</div>
  <form className="real-filters" action="/events"><input type="hidden" name="status" value={status}/><input aria-label="Rechercher un événement" name="q" defaultValue={q} placeholder="Rechercher un événement"/><select aria-label="Catégorie" name="category" defaultValue={category}><option value="">Toutes catégories</option>{Array.from(new Set([category,...['concerts','soirees','culture','sports','workshops','gastronomie','conferences','networking','mode','famille','humour','religieux','cinema','caritatif','enfants','gaming','tournee','salon','theatre','bien_etre','festival','auto_moto','autre']])).filter(Boolean).map(c=><option key={c} value={c}>{c.replaceAll('_',' ')}</option>)}</select><select aria-label="Prix" name="price" defaultValue={price}><option value="all">Tous les prix</option><option value="free">Gratuit</option><option value="paid">Payant</option></select><select aria-label="Tri" name="sort" defaultValue={sort}><option value="recommended">Ordre recommandé</option><option value="recent">Date décroissante</option></select><button type="submit">Filtrer</button></form>
  <nav className="real-statuses" aria-label="Statuts">{statuses.map(([s,label])=><Link key={s} aria-current={status===s?'page':undefined} href={href(s)}>{label}</Link>)}<Link className="real-reset" href="/events"><svg aria-hidden="true" focusable="false" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9 9 0 0 0-6.4 2.6L3 8"/><path d="M3 3v5h5"/></svg>Réinitialiser</Link></nav>
  <div className="real-between"><h2>{statuses.find(s=>s[0]===status)?.[1]==='Tous'?'Tous les événements':statuses.find(s=>s[0]===status)?.[1]}</h2><span>{error?'—':count??0} événement(s)</span></div>
  {error?<div className="real-empty" role="alert">Impossible de charger les événements. <Link href={href(status,requested)}>Réessayer</Link></div>:events.length===0?<div className="real-empty"><h2>Aucun événement</h2><Link href="/events/new">Créer un événement</Link> · <Link href="/events">Voir tous</Link></div>:<div className={'real-columns'+(priority?' has-priority':'')}>{priority&&<section><h2>Ton prochain événement</h2><Card event={priority} featured now={now}/></section>}{others.length>0&&<section><h2>{priority?'Autres événements':'Liste des événements'}</h2>{others.map(e=><Card key={e.id} event={e} featured={false} now={now}/>)}</section>}</div>}
  {!error&&pages>1&&<nav className="real-pagination" aria-label="Pagination">{requested>1&&<Link href={href(status,requested-1)}>‹ Précédent</Link>}<span>Page {requested} / {pages}</span>{requested<pages&&<Link href={href(status,requested+1)}>Suivant ›</Link>}</nav>}
 </div>
}
