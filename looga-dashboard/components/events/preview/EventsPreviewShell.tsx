'use client'
import type { ReactNode } from 'react'
import { useState, useRef } from 'react'
import Link from 'next/link'

const items=[
 {href:'/',label:'Vue d’ensemble',icon:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'},
 {href:'/events-preview',label:'Événements',icon:'M4 5h16v16H4z M8 3v4 M16 3v4 M4 10h16'},
 {href:'/team',label:'Mon équipe',icon:'M3 21v-2a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v2 M13 4a4 4 0 0 1 0 7 M20 21v-2a5 5 0 0 0-3-5 M9 4a4 4 0 1 0 0 8 4 4 0 1 0 0-8'},
 {href:'/payouts',label:'Reversements',icon:'M4 5h15v15H4z M15 11h6v5h-6z'},
 {href:'/settings',label:'Paramètres',icon:'M4 7h16 M4 17h16 M9 4v6 M15 14v6'}
]
function Icon({path}:{path:string}){return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>}
export default function EventsPreviewShell({ children }: { children: ReactNode }) {
 const [collapsed,setCollapsed]=useState(false),[menu,setMenu]=useState(false)
 const trigger=useRef<HTMLButtonElement>(null)
 const close=()=>{setMenu(false);trigger.current?.focus()}
 return <div className="events-preview-shell" data-rail-collapsed={collapsed}>
    <aside className="events-preview-rail" aria-label="Navigation de démonstration" data-menu-open={menu} onKeyDown={e=>{if(e.key==='Escape'&&menu)close()}}>
      <div className="ep-rail-top"><strong className="events-preview-brand"><span className="ep-brand-full">looga <small>PRO</small></span><span className="ep-brand-short" aria-hidden="true">L.</span></strong>
      <button type="button" className="ep-rail-toggle" aria-label={collapsed?'Agrandir la navigation':'Réduire la navigation'} aria-expanded={!collapsed} onClick={()=>setCollapsed(v=>!v)}><Icon path={collapsed?'M9 5l7 7-7 7':'M15 5l-7 7 7 7'}/></button>
      <button type="button" ref={trigger} className="ep-mobile-toggle" aria-label={menu?'Fermer le menu':'Ouvrir le menu'} aria-expanded={menu} aria-controls="ep-preview-navigation" onClick={()=>setMenu(v=>!v)}><Icon path={menu?'M6 6l12 12 M18 6L6 18':'M4 6h16 M4 12h16 M4 18h16'}/></button></div>
      <div className="ep-rail-content" id="ep-preview-navigation"><nav aria-label="Rubriques principales">{items.map(item=><Link key={item.href} href={item.href} prefetch={false} title={item.label} aria-label={item.label} aria-current={item.href==='/events-preview'?'page':undefined} onClick={()=>setMenu(false)}><Icon path={item.icon}/><span>{item.label}</span></Link>)}</nav>
      <div className="ep-rail-footer"><Link href="/settings" prefetch={false} title="Mon compte" aria-label="Mon compte" onClick={()=>setMenu(false)}><Icon path="M12 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2"/><span>Mon compte</span></Link><span className="events-preview-note">Prévisualisation isolée</span></div></div>
    </aside>
    <main className="events-preview-main">
      <header className="events-preview-banner"><span>MODE DÉMONSTRATION</span><span>E14.17</span></header>
      {children}
    </main>
  </div>
}
