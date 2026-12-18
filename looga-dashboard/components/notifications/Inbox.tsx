'use client'
import {usePathname} from 'next/navigation'
import {createContext,useContext,useEffect,useCallback,useState,useRef,type ReactNode} from 'react'
import {createClient} from '@/lib/supabase/client'
import Link from 'next/link'
import './inbox.css'
const names={sales:'Ventes',events:'Événements',finance:'Finances',team:'Équipe',security:'Sécurité',looga:'Looga'}
type Category=keyof typeof names
type Item={cursor_id:string;title:string;body:string;category:Category;created:string;important:boolean;archived:string|null;read_at:string|null;destination:string;kind:string}
type Snapshot={uid:string;agent:boolean;items:Item[];unread:number;settings:Record<string,string|boolean>;revision:number}
type State={data?:Snapshot;error:string;busy:boolean;agent:boolean;version:number;act:(op:string,id?:string,extra?:object)=>Promise<void>}
const Context=createContext<State|null>(null)
const zone='Africa/Abidjan'
const day=(i:Item)=>new Date(i.created).toLocaleDateString('fr-FR',{timeZone:zone,dateStyle:'long'})
const count=(n:number)=>n>99?'99+':n
const enabled=['https://qkmfnrwqjmecpkgbjfjk.supabase.co', 'https://pqecuknwvwgdjjemfyjk.supabase.co'].includes(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
export function destination(agent:boolean,d:string,id?:string){
 if(d==='message')return ''
 if(d==='account')return (agent?'/auth/personal':'/account')+'#security'
 if(agent)return null
 if(['event','tickets','statistics','edit'].includes(d)&&id&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id))
 return '/events/'+id+({edit:'/edit',tickets:'#ticketing',statistics:'#statistics'}[d]??'')
 return new Map([['team','/team'],['wallet','/payouts'],['events','/events'],['settings','/settings#verification']]).get(d)??null
}
async function rpc(op:string,x:object){
 if(!enabled)throw Error()
 const {data,error}=await createClient().rpc('org08_inbox',{op,x})
 if(error||!data)throw Error(error?.code??'')
 return data
}
export function InboxProvider({uid,agent=false,children}:{uid:string;agent?:boolean;children:ReactNode}){
 const [data,set]=useState<Snapshot>(),[error,fail]=useState(''),[busy,wait]=useState(false),[version,bump]=useState(0),[toasts,show]=useState<Item[]>([])
 const ready=useRef(false),last=useRef<string|null>(null),epoch=useRef(0),lock=useRef(false),stopped=useRef(false)
 const clear=useCallback(()=>{epoch.current++;set(undefined);show([]);last.current=null;bump(i=>i+1)},[])
 const refresh=useCallback(async()=>{
  if(stopped.current)return
  const n=++epoch.current
  try{
   if(!enabled)throw Error()
   if(!ready.current){
    const probe=await createClient().rpc('org08_ready')
    if(probe.error||probe.data!==true){fail('Notifications internes en attente de synchronisation.');return}
    ready.current=true
   }
   const v:Snapshot=await rpc('list',{})
   if(n!==epoch.current)return
   if(v.uid!==uid||v.agent!==agent){clear();fail('Compte modifié. Recharge la page.');return}
   if(last.current!==null){
    const latest=v.items.filter(i=>!i.read_at&&BigInt(i.cursor_id)>BigInt(last.current!))
    show(old=>[...latest,...old.filter(i=>v.items.some(x=>x.cursor_id===i.cursor_id&&!x.read_at))].slice(0,3))
   }
   const top=v.items[0]?.cursor_id??'0'
   if(!last.current||BigInt(top)>BigInt(last.current))last.current=top
   set(v);bump(i=>i+1);fail('')
  }catch(e){
   if(n!==epoch.current)return
   if(e instanceof Error&&['42501','PGRST301','PGRST303'].includes(e.message))clear()
   fail(enabled?'Synchronisation indisponible. Nouvelle tentative à la reconnexion.':'Notifications internes indisponibles sur cet environnement.')
  }
 },[uid,agent,clear])
 useEffect(()=>{
  stopped.current=false
  void refresh()
  if(!enabled)return
  const db=createClient()
  let timer:ReturnType<typeof setTimeout>,offline=false
  const sync=()=>{clearTimeout(timer);timer=setTimeout(refresh,250)}
  const channel=db.channel('inbox-'+uid).on('postgres_changes',{event:'*',schema:'public',table:'org08_signal',filter:'actor=eq.'+uid},sync).subscribe(s=>{offline=s!=='SUBSCRIBED';if(!offline)sync()})
  const fallback=setInterval(()=>{if(offline&&!document.hidden)sync()},90000)
  const {data:{subscription}}=db.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'||(session&&session.user.id!==uid)){stopped.current=true;clear();void db.removeChannel(channel)}
  })
  window.addEventListener('online',sync);window.addEventListener('focus',sync)
  return ()=>{stopped.current=true;epoch.current++;clearTimeout(timer);clearInterval(fallback);subscription.unsubscribe();void db.removeChannel(channel);window.removeEventListener('online',sync);window.removeEventListener('focus',sync)}
 },[uid,refresh,clear])
 async function act(op:string,id?:string,extra:object={}){
  if(lock.current||!data||stopped.current)return
  lock.current=true;wait(true)
  try{
   const res=await rpc(op==='open'?'read':op,{id,...extra})
   if(stopped.current)return
   if(op==='open'){
    const url=destination(agent,res.dest,res.ref)
    if(url===null){fail('Destination devenue inaccessible.');return}
    if(url){window.location.assign(url);return}
   }
   await refresh()
  }catch{await refresh();fail('Action non confirmée. Vérifie tes droits ou actualise la liste.')}
  finally{wait(false);lock.current=false}
 }
 return <Context.Provider value={{data,error,busy,agent,version,act:(op,id,x)=>act(op,id,x)}}>{children}
 <div className="o8 o8-float" aria-live="polite">{toasts.map(i=><Toast key={i.cursor_id} item={i} close={()=>show(t=>t.filter(x=>x.cursor_id!==i.cursor_id))}/>)}</div></Context.Provider>
}
function Toast({item,close}:{item:Item;close:()=>void}){
 const ctx=useContext(Context)!
 const latest=useRef(close);latest.current=close
 useEffect(()=>{const timer=setTimeout(()=>latest.current(),item.category==='security'?10000:5000);return()=>clearTimeout(timer)},[item.category])
 return <aside><button onClick={()=>ctx.act('open',item.cursor_id)}>{item.title}</button><button aria-label="Fermer" onClick={close}>×</button></aside>
}
export function Bell({fallback}:{fallback?:ReactNode}={}){
 const [opened,toggle]=useState(false),ctx=useContext(Context),box=useRef<HTMLDialogElement>(null)
 if(!ctx)return <>{fallback}</>
 if(!ctx.data&&fallback)return <>{fallback}</>
 const n=ctx.data?.unread
 return <div className="o8"><button className="o8-bell" id="dash-notifications-trigger" aria-label={'Notifications'+(n===undefined?'':' · '+n+' non lues')} onClick={()=>{toggle(true);box.current?.showModal()}}>
 <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8"><path d="M5 10a7 7 0 0 1 14 0l2 7H3L5 10ZM9 20q3 4 6 0"/></svg>{!!n&&<b>{count(n)}</b>}</button>
 <dialog onClose={()=>toggle(false)} ref={box} onClick={e=>{if(e.target===e.currentTarget)box.current?.close()}} aria-label="Notifications"><div><button className="o8-close" aria-label="Fermer" onClick={()=>box.current?.close()}>×</button>{opened&&<Center quick close={()=>box.current?.close()}/>}</div></dialog></div>
}
const categories = {
 sales:['M3 20h18 M6 16v-4 M12 16V8 M18 16V4','Commandes et seuils de remplissage'],
 events:['M4 5h16v15H4z M4 10h16 M8 3v4 M16 3v4','Publications et rappels'],
 finance:['M20 7H4V5l13-2v4 M4 7v13h16V7 M20 12h-6v4h6','Mouvements du portefeuille'],
 team:['M3 20v-2a6 6 0 0 1 12 0v2 M5 7a4 4 0 1 0 8 0 4 4 0 0 0-8 0 M16 4a4 4 0 0 1 0 7 M17 13q5 1 4 7','Invitations et missions'],
 security:['M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-6','Protection de ton compte'],
 looga:['M3 10l16-6v16L3 14z M6 15l2 6h4l-2-5','Actualités et communications'],
}
export function PreferencesPanel(){
 const ctx=useContext(Context)
 if(!ctx)return null
 const {data,busy,error,agent,act}=ctx
 const save=(key:string,value:string|boolean)=>act('preferences',undefined,{key,value,revision:data?.revision})
 return <section className="o8 o8-prefs" id="notifications"><h3>Notifications internes</h3>
 {error&&<p role="alert">{error}</p>}
 {data&&<fieldset disabled={busy}>{Object.entries(names).filter(([k])=>!agent||['team','security','looga'].includes(k)).map(([k,v])=>
 <label key={k} className="notice-choice">
 <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="#ff5c1a" strokeWidth="1.8" strokeLinejoin="round"><path d={categories[k as Category][0]}/></svg>
 <span>{v}<small>{categories[k as Category][1]}</small></span>
 {k==='security'?<small>Toujours actives</small>:<input type="checkbox" aria-label={v} role="switch" checked={data.settings[k]!==false} onChange={e=>save(k,e.target.checked)}/>}</label>)}
 {!agent&&<label>Fréquence des alertes de vente<select value={String(data.settings.frequency??'instant')} onChange={e=>save('frequency',e.target.value)}><option value="instant">Instantané</option><option value="group">Toutes les 15 minutes</option><option value="off">Désactivé</option></select></label>}</fieldset>}
 <p>Les alertes obligatoires restent actives. E-mail et push bientôt disponibles.</p></section>
}
export function Center({quick=false,close}:{quick?:boolean;close?:()=>void}){
 const {agent,data,error,version,act,busy}=useContext(Context)!
 const [filter,state]=useState('all'),[cat,category]=useState(''),[q,search]=useState(''),[list,set]=useState<Item[]>([]),[pending,load]=useState(false),[failed,fail]=useState(false),[limit,more]=useState(20)
 const restored=useRef(false)
 useEffect(()=>{
  const saved=history.state?.org08
  if(quick||!data||restored.current||!saved||saved.uid!==data.uid||pending||saved.filter!==filter||saved.q!==q||saved.cat!==cat||saved.limit!==limit)return
  const t=setTimeout(()=>{window.scrollTo(0,saved.y);restored.current=true},350)
  return()=>clearTimeout(t)
 },[data,quick,filter,q,limit,cat,pending])
 const basic=filter==='all'&&!cat&&!q&&limit===20
 const items=basic?data?.items??[]:list
 useEffect(()=>{
  if(quick)return
  const saved=history.state?.org08
  if(saved&&saved.uid===data?.uid){category(saved.cat);state(saved.filter);search(saved.q);more(saved.limit)}
 },[quick,data?.uid])
 function open(id:string){
  if(!quick)history.replaceState({...history.state,org08:{uid:data?.uid,filter,cat,q,limit,y:scrollY}},'')
  void act('open',id)
 }
 const route=agent?'/auth/personal/notifications':'/notifications'
 useEffect(()=>{
  if(basic||!data){set([]);fail(false);load(false);return}
  let active=true
  load(true)
  const timer=setTimeout(async()=>{
   try{
    const rows:Item[]=[]
    while(rows.length<limit&&active){
     const v:Snapshot=await rpc('list',{state:filter,category:cat,q,before:rows.at(-1)?.cursor_id})
     if(v.uid!==data.uid||v.agent!==agent)throw Error()
     rows.push(...v.items)
     if(v.items.length<20)break
    }
    if(active){set([...new Map(rows.map(i=>[i.cursor_id,i])).values()]);fail(false)}
   }catch{if(active)fail(true)}finally{if(active)load(false)}
  },q?250:0)
  return()=>{active=false;clearTimeout(timer)}
 },[version,filter,cat,q,limit,data,basic,agent])
 function reset(){set([]);more(20)}
 return <div className={'o8 o8-panel '+(quick?'':'o8-page')}>
 <h2>Notifications {data&&<small>{data.unread} non lue(s)</small>}</h2>
 <div className="o8-tools">{(quick?['all','unread']:['all','unread','read','archive']).map((k,i)=><button key={k} aria-pressed={filter===k} onClick={()=>{reset();state(k)}}>{['Toutes','Non lues','Lues','Archives'][i]}</button>)}</div>
 {!quick&&<div className="o8-tools"><input type="search" aria-label="Recherche" placeholder="Rechercher…" maxLength={100} value={q} onChange={e=>{reset();search(e.target.value)}}/><select aria-label="Catégorie" value={cat} onChange={e=>{reset();category(e.target.value)}}><option value="">Toutes les catégories</option>{Object.entries(names).filter(([k])=>!agent||['security','team','looga'].includes(k)).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></div>}
 <div className="o8-tools"><button disabled={!data?.unread||busy} onClick={()=>act('all')}>Tout marquer comme lu</button><a onClick={close} href={agent?route+'#notifications':'/settings#notifications'}>Préférences</a></div>
 {(error||failed)&&<p role="alert">{error||'Lecture indisponible.'}</p>}
 {(!data&&!error||pending)&&<p>Chargement…</p>}
 {data&&!error&&!failed&&!pending&&!items.length&&<div className="o8-empty">{basic||filter==='unread'&&!q&&!cat?<><strong>Vous êtes à jour !</strong><p>On vous tient au courant dès qu'il y a du nouveau.</p></>:<p>Aucun résultat.</p>}</div>}
 {data&&items.slice(0,quick?5:items.length).map((i,index)=><div key={i.cursor_id}>
 {(!index||day(items[index-1])!==day(i))&&<h3>{day(i)}</h3>}
 <article data-unread={!i.read_at}><button className="o8-main" disabled={busy} onClick={()=>open(i.cursor_id)}>
 <small>{names[i.category]} · {new Date(i.created).toLocaleTimeString('fr-FR',{timeZone:zone,timeStyle:'short'})} · {i.archived?'Archivée':i.read_at?'Lue':'Non lue'}{i.important?' · Important':''}</small>
 <strong>{i.title}</strong><span>{i.body}</span>
 <em>{new Map([['edit','Finaliser l’événement'],['account','Vérifier les sessions'],['team',i.kind==='expire'?'Renvoyer une invitation':'Consulter l’équipe'],['settings','Consulter la demande'],['wallet','Mon portefeuille'],['tickets','Gérer les billets'],['statistics','Statistiques'],['event','Voir l’événement']]).get(i.destination)}</em>
 </button><div className="o8-tools">{!i.archived&&<button disabled={busy} onClick={()=>act(i.read_at?'unread':'read',i.cursor_id)}>{i.read_at?'Marquer non lue':'Marquer lue'}</button>}<button disabled={busy} onClick={()=>act(i.archived?'restore':'archive',i.cursor_id)}>{i.archived?'Restaurer':'Archiver'}</button></div></article>
 </div>)}
 {quick?<Link href={route} onClick={close}>Voir toutes les notifications →</Link>:<>
 {items.length>=limit&&<button disabled={pending} onClick={()=>more(limit+20)}>Charger la suite</button>}
 {agent&&<><PreferencesPanel/><Link href="/auth/personal">Mon compte</Link></>}</>}
 </div>
}
export function TopBell({agent=false}:{agent?:boolean}){
 const path=usePathname()
 return path==='/'?null:<div className="o8-bar"><Bell/></div>
}
