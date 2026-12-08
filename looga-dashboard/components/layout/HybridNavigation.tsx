'use client'
import Link from 'next/link'
import {usePathname,useRouter} from 'next/navigation'
import {useState,useRef,useEffect,useCallback} from 'react'
import {createClient} from '@/lib/supabase/client'
const items=[
 {href:'/',label:'Vue d’ensemble',icon:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'},
 {href:'/events',label:'Événements',icon:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16'},
 {href:'/team',label:'Mon équipe',icon:'M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M13 4a4 4 0 0 1 0 7 M20 21v-2a5 5 0 0 0-3-5 M9 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8'},
 {href:'/payouts',label:'Mon portefeuille',icon:'M4 5h15v15H4z M15 11h6v5h-6z'}
]
function Icon({path}:{path:string}){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>}

export default function HybridNavigation(){
 const pathname=usePathname(),router=useRouter()
 const [collapsed,setCollapsed]=useState(false),[menu,setMenu]=useState(false)
 const [busy,setBusy]=useState(false),[error,setError]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 const panel=useRef<HTMLDivElement>(null),closeButton=useRef<HTMLButtonElement>(null),swipe=useRef<{x:number;y:number}|null>(null)
 const close=useCallback(()=>{setMenu(false);trigger.current?.focus()},[])
 useEffect(()=>{
  if(!menu)return
  const media=window.matchMedia('(max-width:767px)')
  if(!media.matches){setMenu(false);return}
  const main=document.querySelector<HTMLElement>('.looga-pro-content'),previous=main?.inert??false
  if(main)main.inert=true
  closeButton.current?.focus()
  const resize=()=>{if(!media.matches)setMenu(false)}
  media.addEventListener('change',resize)
  return ()=>{if(main)main.inert=previous;media.removeEventListener('change',resize)}
 },[menu])
 useEffect(()=>{setMenu(false)},[pathname])
 function trap(e:React.KeyboardEvent<HTMLDivElement>){
  if(!menu||e.key!=='Tab')return
  const nodes=Array.from(panel.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')??[])
  const first=nodes[0],last=nodes[nodes.length-1]
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
 }
 const active=(href:string)=>href==='/'?pathname==='/':pathname===href||pathname.startsWith(href+'/')
 async function logout(){
  setBusy(true);setError(false)
  try{const {error}=await createClient().auth.signOut();if(error)throw error;setMenu(false);router.replace('/login');router.refresh()}
  catch{setError(true)}finally{setBusy(false)}
 }
 return <aside className="looga-pro-sidebar" aria-label="Navigation organisateur" data-collapsed={collapsed} data-menu-open={menu} onKeyDown={e=>{if(e.key==='Escape'&&menu)close()}}>
 <div className="lp-rail-top"><Link href="/" className="looga-pro-brand" aria-label="Looga Pro — Accueil" onClick={()=>{if(menu)close()}}><span className="lp-brand-full">looga <small>PRO</small></span><span className="lp-brand-short" aria-hidden="true">L.</span></Link>
 <button type="button" className="lp-rail-toggle" aria-label={collapsed?'Agrandir la navigation':'Réduire la navigation'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}><Icon path={collapsed?'M9 5l7 7-7 7':'M15 5l-7 7 7 7'}/></button>
 <button ref={trigger} type="button" className="lp-mobile-toggle" aria-label={menu?'Fermer le menu':'Ouvrir le menu'} aria-expanded={menu} aria-controls="lp-navigation-content" aria-haspopup="dialog" onClick={()=>menu?close():setMenu(true)}><Icon path={menu?'M6 6l12 12 M18 6L6 18':'M4 6h16 M4 12h16 M4 18h16'}/></button></div>
 {menu&&<button type="button" className="lp-mobile-backdrop" aria-label="Fermer le menu en dehors" tabIndex={-1} onClick={close}/>}
 <div ref={panel} className="lp-rail-content" id="lp-navigation-content" role={menu?'dialog':undefined} aria-modal={menu?true:undefined} aria-label={menu?'Menu organisateur':undefined} onKeyDown={trap} onTouchStart={e=>{const t=e.touches[0];swipe.current=t?{x:t.clientX,y:t.clientY}:null}} onTouchCancel={()=>{swipe.current=null}} onTouchEnd={e=>{const start=swipe.current,t=e.changedTouches[0];swipe.current=null;if(menu&&start&&t&&start.x-t.clientX>75&&Math.abs(start.y-t.clientY)<50)close()}}>
 <div className="lp-drawer-header"><span className="looga-pro-brand" aria-hidden="true">looga <small>PRO</small></span><button ref={closeButton} type="button" className="lp-drawer-close" aria-label="Fermer le menu latéral" onClick={close}><Icon path="M6 6l12 12 M18 6L6 18"/></button></div>
 <p className="lp-drawer-caption">ESPACE ORGANISATEUR</p><nav aria-label="Rubriques principales">{items.map(item=><Link key={item.href} href={item.href} prefetch={false} title={item.label} aria-label={item.label} aria-current={active(item.href)?'page':undefined} onClick={()=>{if(menu)close()}}><Icon path={item.icon}/><span>{item.label}</span></Link>)}</nav>
 <div className="looga-pro-sidebar-footer" role="group" aria-label="Compte et organisation"><p className="lp-personal-caption">COMPTE ET ORGANISATION</p><Link href="/settings" prefetch={false} title="Paramètres" aria-label="Paramètres" aria-current={active("/settings")?"page":undefined} onClick={()=>{if(menu)close()}}><Icon path="M4 7h16 M4 17h16 M9 4v6 M15 14v6"/><span>Paramètres</span></Link><Link href="/account" prefetch={false} title="Mon compte" aria-label="Mon compte" aria-current={active("/account")?"page":undefined} onClick={()=>{if(menu)close()}}><Icon path="M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2"/><span>Mon compte</span></Link><button type="button" disabled={busy} aria-label="Déconnexion" title="Déconnexion" onClick={logout}><Icon path="M10 4H4v16h6 M10 12h11 M17 8l4 4-4 4"/><span>Déconnexion</span></button>{error&&<p role="alert">Déconnexion impossible. Réessayer.</p>}</div></div></aside>
}
