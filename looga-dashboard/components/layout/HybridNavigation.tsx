'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const navItems = [
  {
    href: '/',
    label: 'Vue d\'ensemble',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    href: '/events',
    label: 'Événements',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <rect x="3" y="4" width="18" height="18" rx="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    href: '/team',
    label: 'Mon équipe',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    href: '/payouts',
    label: 'Reversements',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <path d="M20 12V8H6a2 2 0 0 1 0-4h12v4" />
        <path d="M4 6v12a2 2 0 0 0 2 2h14v-4" />
        <path d="M18 12a2 2 0 0 0 0 4h4v-4Z" />
      </svg>
    ),
  },
  {
    href: '/settings',
    label: 'Paramètres',
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
]


const createIcon = <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>
const moreIcon = <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>

export default function HybridNavigation() {
 const pathname=usePathname()
 const router=useRouter()
 const dialog=useRef<HTMLDialogElement>(null)
 const moreButton=useRef<HTMLButtonElement>(null)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState(false)
 const home=pathname==='/'||pathname==='/dashboard-preview'
 const studio=pathname==='/events/new'
 const active=(href:string)=>href==='/'?home:!studio&&(pathname===href||pathname.startsWith(href+'/'))
 const close=()=>dialog.current?.close()
 async function logout(){
  setBusy(true);setError(false)
  try{
   const {error}=await createClient().auth.signOut()
   if(error)throw error
   close();router.replace('/login');router.refresh()
  }catch{setError(true)}finally{setBusy(false)}
 }
 return <>
  <aside className="looga-pro-sidebar" aria-label="Navigation organisateur">
   <Link href="/" className="looga-pro-brand">looga <small>PRO</small></Link>
   <Link href="/events/new" className="looga-pro-create" aria-current={studio?'page':undefined}>{createIcon}<span>Créer un événement</span></Link>
   <nav aria-label="Rubriques principales">
    {navItems.map(item=><Link key={item.href} href={item.href} aria-current={active(item.href)?'page':undefined}>{item.icon}<span>{item.label}</span></Link>)}
   </nav>
   <div className="looga-pro-sidebar-footer"><button type="button" disabled={busy} onClick={logout}>Déconnexion</button>{error&&<p role="alert">Déconnexion impossible. Réessayer.</p>}</div>
  </aside>
  <nav className="looga-pro-bottom" aria-label="Navigation mobile">
   {[navItems[0],navItems[1]].map((item,i)=><Link key={item.href} href={item.href} aria-current={active(item.href)?'page':undefined}>{item.icon}<span>{i===0?'Accueil':'Événements'}</span></Link>)}
   <Link href="/events/new" className="looga-pro-center" aria-label="Créer un événement" aria-current={studio?'page':undefined}><span className="looga-pro-plus">{createIcon}</span><span>Créer</span></Link>
   <Link href="/payouts" aria-current={active('/payouts')?'page':undefined}>{navItems[3].icon}<span>Finances</span></Link>
   <button type="button" ref={moreButton} aria-haspopup="dialog" data-active={active('/team')||active('/settings')} onClick={()=>dialog.current?.showModal()}>{moreIcon}<span>Plus</span></button>
  </nav>
  <dialog ref={dialog} className="looga-pro-more" aria-labelledby="looga-pro-more-title" onClose={()=>moreButton.current?.focus()} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="looga-pro-more-inner">
    <header><h2 id="looga-pro-more-title">Mon espace</h2><button type="button" onClick={close} aria-label="Fermer le menu">✕</button></header>
    {[navItems[2],navItems[4]].map(item=><Link key={item.href} href={item.href} onClick={close} aria-current={active(item.href)?'page':undefined}>{item.icon}<span>{item.label}</span><span aria-hidden="true">›</span></Link>)}
    <button type="button" disabled={busy} onClick={logout}>Déconnexion</button>
    {error&&<p role="alert">Déconnexion impossible. Réessayer.</p>}
   </div>
  </dialog>
 </>
}
