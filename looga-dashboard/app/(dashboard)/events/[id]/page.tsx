import { formatEventStart, formatEventEnd, formatEventHours, getEventLifecycle } from '../../../../../packages/event-time'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import TopNav from '@/components/layout/TopNav'
import EventStatusBadge from '@/components/events/EventStatusBadge'
import AssignmentsSection from '@/components/events/AssignmentsSection'
import type { Event, TicketScan } from '@/types'
import LiveCommandTabs from './LiveCommandTabs'
import './command-live.css'

type Params={params:Promise<{id:string}>}
type Reservation={id:string;ticket_number:string;quantity:number;total_price:number;status:string;ticket_type_id:string;profiles?:{name:string}|{name:string}[]|null}
const number=(n:number|null)=>n===null?'—':new Intl.NumberFormat('fr-FR').format(n)
const money=(n:number|null)=>n===null?'—':number(n)+' FCFA'
const date=(s:string|null|undefined)=>s&&Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat('fr-FR',{dateStyle:'long',timeZone:'Africa/Abidjan'}).format(new Date(s)):'À définir'
const stamp=(s:string)=>Number.isFinite(Date.parse(s))?new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(new Date(s)):'—'
const relation=<T,>(v:T|T[]|null|undefined):T|null=>Array.isArray(v)?v[0]??null:v??null
function Unavailable(){return <p role="status" className="lc-alert">Données momentanément indisponibles.</p>}
function Empty({children}:{children:React.ReactNode}){return <p className="lc-empty">{children}</p>}
function ScanRows({scans}:{scans:TicketScan[]|null}){return scans===null?<Unavailable/>:!scans.length?<Empty>Aucun scan enregistré.</Empty>:<div className="lc-table-wrap"><table><thead><tr><th>Heure</th><th>Participant</th><th>Billet</th><th>Statut</th></tr></thead><tbody>{scans.map(scan=>{const ticket=relation(scan.tickets);return <tr key={scan.id}><td>{stamp(scan.scanned_at)}</td><td>{relation(ticket?.profiles)?.name??'—'}</td><td>{relation(ticket?.ticket_types)?.name??'—'}</td><td><span className={'lc-badge '+(scan.status==='valid'?'lc-green':scan.status==='already_used'?'lc-amber':'lc-red')}>{scan.status==='valid'?'Valide':scan.status==='already_used'?'Déjà utilisé':scan.status==='invalid'?'Invalide':'Inconnu'}</span></td></tr>})}</tbody></table></div>}
export default async function EventDetailPage({params}:Params){
 const {id}=await params,supabase=await createClient()
 const {data:{user}}=await supabase.auth.getUser()
 if(!user)notFound()
 const {data:organizer,error:organizerError}=await supabase.from('organizers').select('id').eq('user_id',user.id).single()
 if(organizerError||!organizer)notFound()
 const {data:event,error:eventError}=await supabase.from('events').select('*, ticket_types(*)').eq('id',id).eq('organizer_id',organizer.id).single()
 if(eventError||!event)notFound()
 const ev=event as Event, temporal=getEventLifecycle(ev,new Date().toISOString()),readOnly=ev.status==='past'||ev.status==='cancelled'||temporal==='past'
 // Same confirmed statuses and face-value sales as the previous detail page. No new financial rule.
 const [sales,participants,scanCount,scanRows]=await Promise.all([
  supabase.from('tickets').select('quantity, total_price, status, ticket_type_id',{count:'exact'}).eq('event_id',id).in('status',['valid','used']),
  supabase.from('tickets').select('id, ticket_number, quantity, total_price, status, ticket_type_id, profiles:user_id(name)',{count:'exact'}).eq('event_id',id).in('status',['valid','used']).order('id',{ascending:true}).limit(100),
  supabase.from('ticket_scans').select('*',{count:'exact',head:true}).eq('event_id',id),
  supabase.from('ticket_scans').select('id, status, scanned_at, scanner_name, tickets(ticket_number, ticket_types(name), profiles:user_id(name))').eq('event_id',id).order('scanned_at',{ascending:false}).limit(20)
 ])
 const complete=!sales.error&&sales.data!==null&&sales.count===sales.data.length
 const tickets=complete?sales.data:null
 const validNumbers=tickets!==null&&tickets.every(t=>Number.isSafeInteger(t.quantity)&&t.quantity>=0&&Number.isSafeInteger(t.total_price)&&t.total_price>=0)
 const sold=validNumbers?tickets!.reduce((s,t)=>s+t.quantity,0):null
 const gross=validNumbers?tickets!.reduce((s,t)=>s+t.total_price,0):null
 const totalScans=scanCount.error?null:scanCount.count
 const scans=scanRows.error?null:(scanRows.data as unknown as TicketScan[]|null)
 const reservations=participants.error?null:participants.data as unknown as Reservation[]|null
 const categories=ev.ticket_types??[]
 const revenueByType=new Map<string,number>(),soldByType=new Map<string,number>()
 if(validNumbers)for(const t of tickets!){revenueByType.set(t.ticket_type_id,(revenueByType.get(t.ticket_type_id)??0)+t.total_price);soldByType.set(t.ticket_type_id,(soldByType.get(t.ticket_type_id)??0)+t.quantity)}
 const overview=<div className="lc-stack">
  <div className="lc-kpis">{[['Places vendues',number(sold)],['Ventes brutes',money(gross)],['Scans enregistrés',number(totalScans)],['Taux d’admission','—']].map(([label,value])=><div className="lc-card lc-kpi" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  {!validNumbers&&<Unavailable/>}
  <section className="lc-card"><h3>Synthèse financière</h3><p>Montant facial des billets confirmés, avant remboursements et reversements. Le solde disponible est consultable dans Mon portefeuille.</p><dl className="lc-grid"><div><dt>Ventes brutes</dt><dd>{money(gross)}</dd></div><div><dt>Solde disponible</dt><dd>—</dd></div></dl><Link className="lc-button" href="/payouts">Mon portefeuille</Link></section>
  <section className="lc-card"><h3>Activité récente</h3><p>20 derniers contrôles au maximum. Un scan n’est pas nécessairement une admission.</p><ScanRows scans={scans}/></section>
 </div>
 const information=<section className="lc-card lc-stack"><h3>Informations générales</h3><dl className="lc-grid">{[['Titre',ev.title],['Catégorie',ev.category],['Lieu',ev.location_name],['Adresse',ev.location_address],['Début',formatEventStart(ev)],['Fin',formatEventEnd(ev)]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||'À définir'}</dd></div>)}</dl><h3>Description</h3><p className="lc-description">{ev.description||'Aucune description renseignée.'}</p>{!readOnly&&<Link className="lc-primary" href={`/events/${id}/edit`}>Modifier l’événement</Link>}</section>
 const ticketing=<section className="lc-card lc-stack"><div className="lc-between"><h3>Catégories de billets</h3>{!readOnly&&<Link className="lc-primary" href={`/events/${id}/edit`}>Modifier la billetterie</Link>}</div>{!categories.length?<Empty>Aucune catégorie configurée.</Empty>:<div className="lc-table-wrap"><table><thead><tr><th>Catégorie</th><th>Prix unitaire</th><th>Stock total</th><th>Disponible</th><th>Places vendues</th><th>Ventes brutes</th></tr></thead><tbody>{categories.map(t=><tr key={t.id}><td>{t.name}</td><td>{money(t.price)}</td><td>{number(t.stock_total)}</td><td>{number(t.stock_remaining)}</td><td>{number(validNumbers?soldByType.get(t.id)??0:null)}</td><td>{money(validNumbers?revenueByType.get(t.id)??0:null)}</td></tr>)}</tbody></table></div>}</section>
 const participantPanel=<section className="lc-card lc-stack"><h3>Réservations confirmées</h3><p>{reservations===null?'':(participants.count===null?'':number(participants.count)+' réservation(s) confirmée(s) · ')+ '100 premières réservations au maximum. Les acheteurs ne représentent pas nécessairement les participants individuels.'}</p>{reservations===null?<Unavailable/>:reservations.length===0?<Empty>Aucune réservation confirmée.</Empty>:<div className="lc-table-wrap"><table><thead><tr><th>Référence</th><th>Acheteur</th><th>Catégorie</th><th>Places</th><th>Montant</th><th>Statut</th></tr></thead><tbody>{reservations.map(t=><tr key={t.id}><td>{t.ticket_number??'—'}</td><td>{relation(t.profiles)?.name??'—'}</td><td>{categories.find(c=>c.id===t.ticket_type_id)?.name??'—'}</td><td>{number(t.quantity)}</td><td>{money(t.total_price)}</td><td>{t.status==='used'?'Utilisé':'Valide'}</td></tr>)}</tbody></table></div>}</section>
 const entries=<section className="lc-card lc-stack"><h3>Journal des contrôles</h3><p>{number(totalScans)} scan(s) enregistré(s) · 20 derniers affichés. Le taux d’admission n’est pas calculé à partir du nombre de scans.</p><ScanRows scans={scans}/></section>
 return <><TopNav title={ev.title} subtitle="Command Center" backHref="/events"/><section className="live-command" aria-label="Command Center">
 <header className="lc-hero"><div><Link className="lc-back" href="/events">← Mes événements</Link><div className="lc-tags"><EventStatusBadge status={ev.status}/><span>{ev.category}</span></div><h2>{ev.title}</h2><p>{ev.event_date||'Date à définir'}{formatEventHours(ev)?' · '+formatEventHours(ev):''} · {ev.location_name||'Lieu à définir'}</p>{readOnly&&<p>Consultation seule</p>}</div>{!readOnly&&<Link className="lc-primary" href={`/events/${id}/edit`}>Modifier l’événement</Link>}</header>
 <LiveCommandTabs overview={overview} information={information} ticketing={ticketing} participants={participantPanel} entries={entries} team={<div className="lc-assignment"><AssignmentsSection eventId={id} readOnly={readOnly}/></div>}/>
 </section></>
}
