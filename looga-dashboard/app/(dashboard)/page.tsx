import Link from 'next/link'
import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import RevenueChart from '@/components/dashboard/RevenueChart'
import {DashboardLayout} from '@/components/dashboard/DashboardLiveLayout'
import {eventStart} from '@/lib/events/real-list'
import './dashboard-live.css'

const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(n:number)=>fmt.format(n)+' FCFA'
type Row={id:string;title:string;event_date:string;event_time:string;status:string;ticket_types:{stock_total:number}[]|null}
type Ticket={event_id:string;quantity:number;total_price:number}
export default async function DashboardPage(){
 const supabase=await createClient()
 const {data:{user}}=await supabase.auth.getUser()
 if(!user)redirect('/login')
 const {data:org,error:orgError}=await supabase.from('organizers').select('id,name').eq('user_id',user.id).single()
 if(orgError||!org)return <div className="pro-dashboard"><p role="alert">Impossible de charger ton compte organisateur.</p><Link href="/settings">Paramètres du compte</Link></div>
 const {data:eventsRaw,error:eventError}=await supabase.from('events').select('id,title,event_date,event_time,status,ticket_types(stock_total)').eq('organizer_id',org.id).order('event_date',{ascending:true}).limit(1000)
 const events=(eventsRaw??[]) as Row[]
 if(eventError||events.length===1000)return <div className="pro-dashboard"><p role="alert">Données événementielles indisponibles ou couverture incomplète.</p><Link href="/events">Mes événements</Link></div>
 const ids=events.map(e=>e.id)
 let tickets:Ticket[]|null=[]
 if(ids.length){
  const result=await supabase.from('tickets').select('event_id,quantity,total_price').in('event_id',ids).in('status',['valid','used']).limit(1000)
  tickets=result.error||!result.data||result.data.length===1000?null:result.data as Ticket[]
 }
 const byEvent=new Map<string,{revenue:number;sold:number;paid:number}>()
 if(tickets)for(const t of tickets){const a=byEvent.get(t.event_id)??{revenue:0,sold:0,paid:0};a.revenue+=t.total_price;a.sold+=t.quantity;if(t.total_price>0)a.paid+=t.quantity;byEvent.set(t.event_id,a)}
 const gross=tickets?tickets.reduce((n,t)=>n+t.total_price,0):null
 const paid=tickets?tickets.reduce((n,t)=>n+(t.total_price>0?t.quantity:0),0):null
 const sold=tickets?tickets.reduce((n,t)=>n+t.quantity,0):null
 const now=Date.now()
 const future=events.filter(e=>e.status==='published'&&(eventStart(e)??-Infinity)>now).sort((a,b)=>eventStart(a)!-eventStart(b)!)
 const next=future[0]
 const capacity=(e:Row)=>e.ticket_types?.length?e.ticket_types.reduce((n,t)=>n+t.stock_total,0):null
 const eligible=events.filter(e=>(e.status==='published'||e.status==='past')&&(capacity(e)??0)>0)
 const cap=eligible.reduce((n,e)=>n+(capacity(e)??0),0)
 const reserved=eligible.reduce((n,e)=>n+(byEvent.get(e.id)?.sold??0),0)
 const fill=tickets&&cap>0?reserved/cap*100:null
 const chart=tickets?events.map(e=>({event_id:e.id,title:e.title,revenue:byEvent.get(e.id)?.revenue??0,tickets_sold:byEvent.get(e.id)?.sold??0})).filter(e=>e.revenue>0).sort((a,b)=>b.revenue-a.revenue).slice(0,6):[]
 const scans=ids.length?await supabase.from('ticket_scans').select('id,status,scanned_at,event_id').in('event_id',ids).order('scanned_at',{ascending:false}).limit(8):{data:[],error:null}
 const name=org.name||'Mon organisation'
 const initials=name.split(/\s+/).slice(0,2).map((x:string)=>x[0]?.toUpperCase()).join('')
 return <div className="pro-dashboard"><div className="dash-probe dash-stack">
 <header className="dash-fintech-header"><div className="dash-fintech-brandrow"><span className="dash-fintech-brand">LOOGA PRO</span><time className="dash-fintech-date">{new Intl.DateTimeFormat('fr-FR',{weekday:'short',day:'numeric',month:'short',timeZone:'Africa/Abidjan'}).format(now)}</time></div><div className="dash-fintech-identity"><Link href="/settings" className="dash-fintech-avatar" aria-label="Mon organisation">{initials}</Link><div className="dash-fintech-copy"><p>Bonjour 👋</p><h1>{name}</h1></div><Link href="/events" className="dash-live-link">Mes événements</Link></div></header>
 <DashboardLayout slots={{
 alertSummary:<h2>Vue d’ensemble</h2>,
 period:<div className="dash-period-filter"><h2>Vue d’ensemble</h2><p className="dash-muted">Depuis le début · données enregistrées</p></div>,
 finance:<section className="dash-panel dash-stack" data-tone="dark"><div className="dash-cockpit"><h2 className="dash-muted">Performance financière</h2><div className="dash-kpi-group"><p className="dash-muted">Chiffre d’affaires</p><div className="dash-kpi-value">{gross===null?'—':money(gross)}</div><p className="dash-muted dash-kpi-caption">Billets valides et utilisés · hors frais acheteur selon le modèle existant</p></div><div className="dash-kpi-divider"/><div className="dash-cockpit-metrics"><section className="dash-kpi-group"><h3>Billets payants</h3><strong className="dash-kpi-value">{paid===null?'—':fmt.format(paid)}</strong><p className="dash-muted dash-kpi-caption">{sold===null?'—':fmt.format(sold)} billets au total</p></section><section className="dash-kpi-group"><h3>Remplissage</h3><strong className="dash-kpi-value">{fill===null?'—':fmt.format(fill)+' %'}</strong>{fill!==null&&<div className="dash-fill-track"><div className="dash-fill-bar" style={{width:Math.min(100,fill)+'%'}}/></div>}<p className="dash-muted dash-kpi-caption">{fill===null?'Capacité indisponible':fmt.format(reserved)+' / '+fmt.format(cap)+' places'}</p></section></div><p className="dash-muted dash-kpi-caption">Revenus nets et comparaisons temporelles : données à rapprocher avant affichage.</p></div></section>,
 balance:<section className="dash-panel dash-stack"><h2>Solde disponible</h2><strong className="dash-kpi-value">—</strong><Link className="dash-live-link" data-variant="secondary" href="/payouts">Consulter les reversements</Link><hr/><h2>Événements à venir</h2><strong className="dash-kpi-value">{future.length}</strong><Link href="/events?status=upcoming">Voir les événements →</Link></section>,
 events:<section className="dash-panel dash-stack"><div className="dash-upcoming-heading"><h2>Prochains événements</h2><Link href="/events?status=upcoming">Voir tout</Link></div>{next?<><div className="dash-upcoming-main"><div className="dash-upcoming-heading"><span className="dash-upcoming-label">PROCHAIN ÉVÉNEMENT</span><span className="dash-countdown">J−{Math.ceil((eventStart(next)!-now)/86400000)}</span></div><h3>{next.title}</h3><p className="dash-upcoming-label">{new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(eventStart(next)!)}</p><div className="dash-upcoming-metrics"><div><p className="dash-upcoming-label">Billets valides / utilisés</p><strong>{tickets?byEvent.get(next.id)?.sold??0:'—'} / {capacity(next)??'—'}</strong></div><div><p className="dash-upcoming-label">Chiffre d’affaires</p><strong>{tickets?money(byEvent.get(next.id)?.revenue??0):'—'}</strong></div></div><Link className="dash-live-link" href={'/events/'+next.id}>Gérer l’événement →</Link></div>{future.slice(1,3).map(e=><Link className="dash-upcoming-row" key={e.id} href={'/events/'+e.id}><span className="dash-upcoming-date">{new Date(eventStart(e)!).getUTCDate()}</span><span className="dash-upcoming-row-copy"><strong>{e.title}</strong><span className="dash-muted">{e.event_date}</span></span>›</Link>)}</>:<><p>Aucun événement à venir</p><Link className="dash-live-link" href="/events/new">Créer un événement</Link></>}</section>,
 chart:<section className="dash-panel dash-stack"><h2>Performance des ventes</h2><p className="dash-muted">Chiffre d’affaires par événement · les six plus importants</p>{chart.length?<RevenueChart data={chart}/>:<p className="dash-chart-space">{tickets?'Aucune vente payante enregistrée.':'Données de ventes indisponibles.'}</p>}</section>,
 alerts:null,
 actions:<section className="dash-panel dash-stack"><h2>Actions rapides</h2><div className="dash-live-list"><Link href="/events/new">Créer un événement →</Link><Link href="/events">Gérer mes événements →</Link><Link href="/team">Mon équipe →</Link><Link href="/payouts">Reversements →</Link></div></section>,
 activity:<section className="dash-panel dash-stack"><h2>Activité récente</h2><p className="dash-muted">Derniers contrôles de billets</p>{scans.error?<p role="alert">Activité indisponible.</p>:!scans.data?.length?<p>Aucun scan enregistré.</p>:scans.data.map(s=><div className="dash-activity-row" key={s.id}><span className="dash-activity-icon">✓</span><div className="dash-activity-copy"><strong>{s.status==='valid'?'Entrée validée':s.status==='already_used'?'Billet déjà utilisé':'Contrôle invalide'}</strong><span className="dash-muted">{events.find(e=>e.id===s.event_id)?.title??'Événement'}</span></div><time className="dash-activity-time">{new Date(s.scanned_at).toLocaleDateString('fr-FR',{timeZone:'Africa/Abidjan'})}</time></div>)}</section>
 }}/></div></div>
}
