import {GET as readWallet} from '@/app/api/wallet/route'
import type {Snapshot} from '@/lib/wallet/ledger'
import {analysis,periods,type Period} from '@/lib/dashboard/period'
import Link from 'next/link'
import {redirect} from 'next/navigation'
import {createClient} from '@/lib/supabase/server'
import DashboardLiveHeader,{type LiveAlert} from '@/components/dashboard/DashboardLiveHeader'
import {LivePeriod,LiveFinance,LiveIcon,LiveActions,LiveAlerts,LiveActivity,LiveChart,DashboardRefresh,DashboardRetry} from '@/components/dashboard/DashboardLiveVisual'
import {DashboardLayout} from '@/components/dashboard/DashboardLiveLayout'
import {eventStart} from '@/lib/events/real-list'
import './dashboard-live.css'

const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1})
const money=(n:number)=>fmt.format(n)+' FCFA'
type Row={created_at:string;updated_at:string;id:string;title:string;event_date:string;event_time:string;start_at:string|null;end_at:string|null;timezone:string;status:string;ticket_types:{stock_total:number;stock_remaining:number|null}[]|null}
type Ticket={purchased_at:string;event_id:string;quantity:number;total_price:number}
export default async function DashboardPage({searchParams}:{searchParams:Promise<{period?:string}>}){
 const requested=(await searchParams).period as Period
 const period=periods.includes(requested)?requested:'Tout'
 const supabase=await createClient()
 const {data:{user}}=await supabase.auth.getUser()
 if(!user)redirect('/login')
 const [{data:org,error:orgError},{data:profile,error:profileError}]=await Promise.all([supabase.from('organizers').select('id,name').eq('user_id',user.id).eq('is_suspended',false).single(),supabase.from('profiles').select('name,avatar_url').eq('id',user.id).eq('role','organizer').eq('is_active',true).single()])
 const personalName=profileError?'':profile?.name?.trim()||''
 const avatarUrl=profileError?null:profile?.avatar_url??null
 if(profileError||!profile||orgError||!org)return <div className="pro-dashboard"><DashboardRetry message="Impossible de charger ton compte organisateur."/><Link prefetch={false} href="/settings">Paramètres de l’organisation</Link></div>
 const {data:eventsRaw,error:eventError}=await supabase.from('events').select('id,title,created_at,updated_at,event_date,event_time,start_at,end_at,timezone,status,ticket_types(stock_total,stock_remaining)').eq('organizer_id',org.id).order('event_date',{ascending:true}).limit(1000)
 const events=(eventsRaw??[]) as Row[]
 const eventsUnavailable=!!eventError||!eventsRaw||events.length===1000
 if(eventsUnavailable)return <div className="pro-dashboard"><div className="dash-probe dash-stack"><DashboardLiveHeader name={personalName} avatarUrl={avatarUrl} organizationName={org.name||''} asOf={new Date().toISOString()} alerts={[]} coverageComplete={false}/><DashboardRefresh asOf={new Date().toISOString()} complete={false}/><DashboardLayout slots={{alertSummary:null,period:<LivePeriod period={period}/>,finance:<section className="dash-panel dash-stack" data-tone="dark"><h2>Performance financière</h2><strong className="dash-kpi-value">—</strong><DashboardRetry message="Données financières indisponibles : les événements n’ont pas pu être chargés."/></section>,balance:<section className="dash-panel dash-stack"><h2>Solde disponible</h2><strong>—</strong><p>Événements à venir : —</p></section>,events:<section className="dash-panel dash-stack"><h2>Prochains événements</h2><DashboardRetry message="Impossible de charger tous tes événements."/><Link prefetch={false} href="/events">Mes événements</Link></section>,chart:<LiveChart unavailable/>,alerts:<LiveAlerts alerts={[]} coverageComplete={false}/>,actions:<LiveActions hasEvents={false}/>,activity:<LiveActivity rows={[]} unavailable asOf={new Date().toISOString()}/>}}/></div></div>
 const ids=events.map(e=>e.id)
 // Independent reads start together after organizer-scoped event IDs are established.
 async function readSales():Promise<Ticket[]|null>{
  const rows:Ticket[]=[]
  for(let i=0;i<ids.length;i+=80){
   const subset=ids.slice(i,i+80)
   let offset=0,total:number|null=null
   do{
    const {data,count,error}=await supabase.from('tickets').select('event_id,quantity,total_price,purchased_at',{count:'exact'}).in('event_id',subset).in('status',['valid','used']).order('id').range(offset,offset+499)
    if(error||!data||count===null||(total!==null&&total!==count)||(!data.length&&offset<count)||data.some(t=>!subset.includes(t.event_id)))return null
    total=count
    offset+=data.length
    rows.push(...data)
    if(rows.length>20000||offset>count)return null
   }while(offset<total)
  }
  return rows
 }
 const [tickets,scans,wallet,invites,board,revocations]=await Promise.all([
  readSales(),
  ids.length?supabase.from('ticket_scans').select('id,status,scanned_at,event_id').in('event_id',ids).order('scanned_at',{ascending:false}).limit(8):{data:[],error:null},
  readWallet().then(async r=>r.ok?await r.json() as Snapshot:null).catch(()=>null),
  supabase.rpc('org05_list'),supabase.rpc('org06_board'),
  supabase.from('staff_accounts').select('authorization_changed_at').eq('organizer_id',org.id)
   .not('authorization_changed_at','is',null).order('authorization_changed_at',{ascending:false}).limit(10)
 ])
 const byEvent=new Map<string,{revenue:number;sold:number;paid:number}>()
 if(tickets)for(const t of tickets){const a=byEvent.get(t.event_id)??{revenue:0,sold:0,paid:0};a.revenue+=t.total_price;a.sold+=t.quantity;if(t.total_price>0)a.paid+=t.quantity;byEvent.set(t.event_id,a)}
 const now=Date.now()
 const statement=wallet?.uid===user.id&&wallet.org===org.id?wallet:null
 let report=null
 try{if(tickets)report=analysis(tickets,statement,period,now)}catch{report=null}
 const {gross,paid,tickets:sold}=report?.current??{gross:null,paid:null,tickets:null}
 const balance=statement?.summary.available??null
 const activity:{id:string;title:string;scannedAt:string;status:string;category:string;label?:string}[]=[]
 function add(category:string,label:string,at:string,title='',status='calendar'){
  if(Number.isFinite(Date.parse(at))&&Date.parse(at)<=now)activity.push({category,label,id:String(activity.length),title,status,scannedAt:at})
 }
 const titles=new Map(events.map(e=>[e.id,e.title]))
 for(const t of tickets??[])add('sales',t.quantity+' billet(s) vendu(s)',t.purchased_at,titles.get(t.event_id),'ticket')
 for(const e of events){
  add('events','Événement créé',e.created_at,e.title)
  if(Date.parse(e.updated_at)>Date.parse(e.created_at))add('events','Événement modifié',e.updated_at,e.title)
 }
 for(const scan of scans.data??[])add('events','',scan.scanned_at,titles.get(scan.event_id),scan.status)
 for(const e of statement?.entries??[])add('finance',e.type,e.date,e.event,'wallet')
 for(const i of invites.data??[]){
  add('team','Invitation créée',i.created_at,'','team')
  if(i.accepted_at)add('team','Invitation acceptée',i.accepted_at,'','team')
 }
 for(const r of revocations.data??[])add('team','Droits modifiés · anciennes autorisations révoquées',r.authorization_changed_at,'','team')
 for(const h of board.data?.history??[])add('team',h.kind==='org06_remove'?'Affectation retirée':h.kind==='org06_create'?'Agent affecté':'Affectation modifiée',h.at_time,titles.get(h.change?.event),'team')
 activity.sort((a,b)=>Date.parse(b.scannedAt)-Date.parse(a.scannedAt))
 const future=events.filter(e=>e.status==='published'&&(eventStart(e)??-Infinity)>now).sort((a,b)=>eventStart(a)!-eventStart(b)!)
 const next=future[0]
 const capacity=(e:Row)=>e.ticket_types?.length?e.ticket_types.reduce((n,t)=>n+t.stock_total,0):null
 const eligible=events.filter(e=>(e.status==='published'||e.status==='past')&&(capacity(e)??0)>0)
 const cap=eligible.reduce((n,e)=>n+(capacity(e)??0),0)
 const reserved=eligible.reduce((n,e)=>n+(byEvent.get(e.id)?.sold??0),0)
 const fill=tickets&&cap>0?reserved/cap*100:null
 const alerts:LiveAlert[]=[]
 let coverageComplete=tickets!==null
 for(const e of future){
  const types=e.ticket_types
  const cap=capacity(e)
  const stockKnown=!!types?.length&&types.every(t=>Number.isSafeInteger(t.stock_total)&&t.stock_total>=0&&typeof t.stock_remaining==='number'&&Number.isSafeInteger(t.stock_remaining)&&t.stock_remaining>=0&&t.stock_remaining<=t.stock_total)
  if(!stockKnown)coverageComplete=false
  if(stockKnown&&types&&cap&&cap>0){
   const remaining=types.reduce((n,t)=>n+(t.stock_remaining??0),0)
   if(remaining>0&&remaining/cap<=.1)alerts.push({id:'stock:'+e.id,title:'Stock de billets bientôt épuisé',detail:e.title+' · '+remaining+' place(s) disponible(s)',href:'/events/'+e.id,action:'Gérer l’événement',priority:'warning'})
  }
  if(tickets&&cap&&cap>0&&(eventStart(e)!-now)<=7*86400000){
   const rate=(byEvent.get(e.id)?.sold??0)/cap*100
   if(rate<30)alerts.push({id:'fill:'+e.id,title:'Remplissage faible',detail:e.title+' · '+fmt.format(rate)+' % rempli',href:'/events/'+e.id,action:'Voir l’événement',priority:'warning'})
  }
 }
 return <div className="pro-dashboard"><div className="dash-probe dash-stack">
 <DashboardLiveHeader name={personalName} avatarUrl={avatarUrl} organizationName={org.name||''} asOf={new Date(now).toISOString()} alerts={alerts} coverageComplete={coverageComplete}/>
 <DashboardRefresh asOf={new Date(now).toISOString()} complete={coverageComplete&&!scans.error&&scans.data!==null}/>
 {events.length===0&&<div className="dash-onboarding"><section className="dash-panel dash-stack" data-tone="dark"><p className="dash-muted">LOOGA PRO · PREMIER ÉVÉNEMENT</p><h2 className="dash-onboarding-title">Ton prochain événement commence ici.</h2><p>Crée ton événement, configure ta billetterie et commence à vendre.</p><Link prefetch={false} className="dash-live-link" href="/events/new">Créer mon premier événement →</Link></section><section className="dash-panel dash-stack"><h2>Bien démarrer</h2><p>Crée ton événement, ajoute tes informations et ta billetterie, puis publie-le.</p><Link prefetch={false} href="/events/new">Commencer →</Link></section></div>}
 <DashboardLayout slots={{
 alertSummary:null,
 period:<LivePeriod period={period}/>,
 finance:<LiveFinance gross={gross} net={report?.current.net??null}>{!report&&<DashboardRetry message="Les données de billetterie sont indisponibles."/>}<div className="dash-kpi-divider"/><div className="dash-cockpit-metrics"><section className="dash-kpi-group"><div className="dash-cockpit-label"><LiveIcon name="ticket"/><h3>Billets payants</h3></div><strong className="dash-kpi-value">{paid===null?'—':fmt.format(paid)}</strong><p className="dash-muted dash-kpi-caption">{sold===null?'—':fmt.format(sold)} billets au total</p></section><section className="dash-kpi-group"><div className="dash-cockpit-label"><LiveIcon name="fill"/><h3>Remplissage actuel</h3></div><strong className="dash-kpi-value">{fill===null?'—':fmt.format(fill)+' %'}</strong>{fill!==null&&<div className="dash-fill-track"><div className="dash-fill-bar" style={{width:Math.min(100,fill)+'%'}}/></div>}<p className="dash-muted dash-kpi-caption">{fill===null?'Capacité indisponible':fmt.format(reserved)+' / '+fmt.format(cap)+' places'}</p></section></div></LiveFinance>,
 balance:<section className="dash-panel dash-stack"><div className="dash-situation-compact"><div className="dash-situation-row"><span className="dash-situation-icon"><LiveIcon name="wallet"/></span><div className="dash-kpi-group"><h2>Solde disponible</h2><strong className="dash-kpi-value">{balance===null?"—":money(balance)}</strong><p className="dash-muted dash-kpi-caption">{balance===null?"Solde non certifié":"Solde actuel · retraits bloqués"}</p></div><Link prefetch={false} className="dash-situation-action" href="/payouts" aria-label="Consulter les reversements"><LiveIcon name="arrow-up-right"/></Link></div><div className="dash-situation-divider"/><Link prefetch={false} className="dash-situation-row dash-situation-events" href="/events?status=upcoming"><span className="dash-situation-icon"><LiveIcon name="calendar"/></span><span className="dash-kpi-group"><span className="dash-situation-label">Événements à venir</span><strong className="dash-kpi-value">{future.length}</strong><span className="dash-muted dash-kpi-caption">Situation actuelle</span></span><span aria-hidden="true">›</span></Link></div></section>,
 events:<section className="dash-panel dash-stack"><div className="dash-upcoming-heading"><h2>Prochains événements</h2><Link prefetch={false} className="dash-upcoming-desktop-link" href="/events?status=upcoming">Voir tout</Link></div>{next?<><div className="dash-upcoming-main"><div className="dash-upcoming-heading"><span className="dash-upcoming-label">PROCHAIN ÉVÉNEMENT</span><span className="dash-countdown">J−{Math.ceil((eventStart(next)!-now)/86400000)}</span></div><h3>{next.title}</h3><p className="dash-upcoming-label">{new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Abidjan'}).format(eventStart(next)!)}</p><div className="dash-upcoming-metrics"><div><p className="dash-upcoming-label">Billets valides / utilisés</p><strong>{tickets?byEvent.get(next.id)?.sold??0:'—'} / {capacity(next)??'—'}</strong></div><div><p className="dash-upcoming-label">Chiffre d’affaires</p><strong>{tickets?money(byEvent.get(next.id)?.revenue??0):'—'}</strong></div></div><div className="dash-upcoming-heading"><span className="dash-upcoming-label">Taux de remplissage</span><strong>{tickets&&(capacity(next)??0)>0?fmt.format((byEvent.get(next.id)?.sold??0)/capacity(next)!*100)+' %':'—'}</strong></div>{tickets&&(capacity(next)??0)>0&&<div className="dash-fill-track"><div className="dash-fill-bar" style={{width:Math.max(0,Math.min(100,(byEvent.get(next.id)?.sold??0)/capacity(next)!*100))+'%'}}/></div>}<Link prefetch={false} className="dash-live-link" href={'/events/'+next.id}>Gérer l’événement →</Link></div>{future.slice(1,3).map(e=><Link prefetch={false} className="dash-upcoming-row" key={e.id} href={'/events/'+e.id}><span className="dash-upcoming-date">{new Date(eventStart(e)!).getUTCDate()}</span><span className="dash-upcoming-row-copy"><strong>{e.title}</strong><span className="dash-muted">{e.event_date}</span></span>›</Link>)}<Link prefetch={false} className="dash-upcoming-mobile-link dash-button" data-variant="secondary" href="/events?status=upcoming">Voir {future.length===1?'l’événement à venir':'les '+future.length+' événements à venir'} <span aria-hidden="true">→</span></Link></>:<><p>Aucun événement à venir</p><Link prefetch={false} className="dash-live-link" href="/events/new">Créer un événement</Link></>}</section>,
 chart:<LiveChart report={report} unavailable={!report}/>,
 alerts:alerts.length||!coverageComplete?<LiveAlerts alerts={alerts} coverageComplete={coverageComplete}/>:null,
 actions:<LiveActions hasEvents={events.length>0}/>,
 activity:<LiveActivity asOf={new Date(now).toISOString()} unavailable={!!scans.error||!!invites.error||!!board.error||!!revocations.error||!tickets||!statement} rows={['sales','events','finance','team'].flatMap(c=>activity.filter(a=>a.category===c).slice(0,10)).sort((a,b)=>Date.parse(b.scannedAt)-Date.parse(a.scannedAt))}/>
 }}/></div></div>
}
