'use client'

import { useRef, useState, useEffect, useSyncExternalStore, type ReactNode } from 'react'
import Link from 'next/link'
import EventLivePreview, { type LivePreviewProps } from './EventLivePreview'

const groups = [
  { title: "L'événement", items: [
    { label: 'Informations générales', id: 'studio-info', short: 'IG' },
    { label: 'Visuels et médias', id: 'studio-media', short: 'VM' },
    { label: 'Dates et horaires', id: 'studio-dates', short: 'DH' },
    { label: 'Localisation', id: 'studio-location', short: 'LO' },
    { label: 'Artistes et intervenants', id: 'studio-lineup', short: 'AI' },
    { label: 'Programmation', id: 'studio-program', short: 'PR' },
  ] },
  { title: 'La billetterie', items: [
    { label: 'Types de billets', id: 'studio-tickets', short: 'TB' },
  ] },
  { title: 'Mise en ligne', items: [
    { label: 'Prévisualisation', id: 'studio-preview', short: 'AP' },
    { label: 'Publication', id: 'studio-publication', short: 'PU' },
  ] },
]

const iconPaths: Record<string, string> = {"IG":"M6 3h8l4 4v14H6z M14 3v5h5 M9 12h6 M9 16h6","VM":"M3 4h18v16H3z M3 17l5-5 4 4 3-3 6 6 M15 8h.01","DH":"M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18","LO":"M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0z M12 10a2 2 0 1 0 0-.01","AI":"M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 8 M20 21v-2a4 4 0 0 0-3-4","PR":"M4 5h16 M4 12h16 M4 19h16 M7 3v4 M12 10v4 M17 17v4","TB":"M3 7h18v4a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z M15 7v2 M15 12v2 M15 17v1","RC":"M5 3h14v18H5z M8 7h8 M8 11h.01 M12 11h.01 M16 11h.01 M8 15h.01 M12 15h.01 M16 15h.01","AP":"M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6","PU":"M12 16V3 M7 8l5-5 5 5 M4 14v6h16v-6"}
function StudioIcon({ name }: { name: string }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={iconPaths[name]} /></svg>
}

const preferenceKey = 'looga-pro-workspace-v1'
const defaultPrefs = 'false|auto|360'
let fallbackPrefs = defaultPrefs
function subscribe(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener('looga-workspace-layout', callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener('looga-workspace-layout', callback)
  }
}
function snapshot() {
  try { return window.localStorage.getItem(preferenceKey) ?? fallbackPrefs }
  catch { return fallbackPrefs }
}
function serverSnapshot() { return defaultPrefs }

type Props = {
  mode: 'create' | 'edit'
  status: string
  dirty: boolean
  startAt?: string | null
  endAt?: string | null
  timezone?: string | null
  children: ReactNode
  title: string
  category: string
  organizerName?:string
  image: string
  photos?: LivePreviewProps['photos']
  date: string
  time: string
  location: string
  description?: string
  about?: LivePreviewProps['about']
  schedule?: LivePreviewProps['schedule']
  artists?: LivePreviewProps['artists']
  activities?: LivePreviewProps['activities']
  tickets: LivePreviewProps['tickets']
}

export default function EventStudioWorkspace({ mode, status, dirty, startAt, endAt, timezone, children, title, category, organizerName, image, photos, date, time, location, description, about, schedule, artists, activities, tickets }: Props) {
  const stored = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const [rawCollapsed, , rawWidth] = stored.split('|')
  const collapsed = rawCollapsed === 'true'
  const [preview,setPreview] = useState<'open'|'closed'>('closed')
  const width = Math.min(460, Math.max(320, Number(rawWidth) || 360))
  const [active, setActive] = useState('studio-info')
  const sectionsDialog = useRef<HTMLDialogElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const navRef = useRef<HTMLElement>(null)
  const contextRef = useRef<HTMLElement>(null)
  useEffect(() => {
    let frame=0
    const update=()=>{
      cancelAnimationFrame(frame)
      frame=requestAnimationFrame(()=>{
        const root=editorRef.current
        if(!root)return
        const nodes=groups.flatMap(g=>g.items).filter(i=>i.id!=='studio-preview').map(i=>root.querySelector<HTMLElement>('#'+i.id)).filter((n): n is HTMLElement=>!!n)
        if(!nodes.length)return
        const header=contextRef.current?.getBoundingClientRect()
        const threshold=Math.max(90,header&&header.top>=0?header.bottom+16:90)
        let current=nodes[0]
        for(const node of nodes){if(node.getBoundingClientRect().top<=threshold)current=node;else break}
        const last=nodes[nodes.length-1]
        if(last.getBoundingClientRect().bottom<=window.innerHeight && last.getBoundingClientRect().top<window.innerHeight && nodes[0].getBoundingClientRect().top<threshold)current=last
        setActive(current.id)
      })
    }
    window.addEventListener('scroll',update,true);window.addEventListener('resize',update)
    const resize=new ResizeObserver(update);if(editorRef.current)resize.observe(editorRef.current)
    const mutations=new MutationObserver(update);if(editorRef.current)mutations.observe(editorRef.current,{childList:true,subtree:true})
    update()
    return()=>{cancelAnimationFrame(frame);resize.disconnect();mutations.disconnect();window.removeEventListener('scroll',update,true);window.removeEventListener('resize',update)}
  },[])
  useEffect(()=>{
    const nav=navRef.current,item=nav?.querySelector<HTMLElement>('[aria-current="location"]');if(!nav||!item||!nav.clientHeight)return
    const a=item.getBoundingClientRect(),b=nav.getBoundingClientRect()
    if(a.top<b.top)nav.scrollTop-=b.top-a.top+8
    else if(a.bottom>b.bottom)nav.scrollTop+=a.bottom-b.bottom+8
    if(a.left<b.left)nav.scrollLeft-=b.left-a.left+8
    else if(a.right>b.right)nav.scrollLeft+=a.right-b.right+8
  },[active])
  const activeLabel = groups.flatMap(group => group.items).find(item => item.id === active)?.label ?? 'Sections'

  function saveLayout(nextCollapsed = collapsed, nextPreview = preview as 'auto' | 'open' | 'closed', nextWidth = width) {
    setPreview(nextPreview === 'open' ? 'open' : 'closed')
    const next = [nextCollapsed, 'closed', nextWidth].join('|')
    fallbackPrefs = next
    try { window.localStorage.setItem(preferenceKey, next) } catch { /* in-memory fallback */ }
    window.dispatchEvent(new Event('looga-workspace-layout'))
  }

  function navigate(id: string) {
    if (id !== 'studio-preview') setActive(id)
    if (sectionsDialog.current?.open) sectionsDialog.current.close()
    if (id === 'studio-preview' && window.matchMedia('(max-width: 767px)').matches) {
      document.getElementById('studio-mobile-preview-trigger')?.click()
      return
    }
    if (id === 'studio-preview') {
      saveLayout(collapsed, 'open')
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' }))
      return
    }
    document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }

  return (
    <div className="studio-container">
      <header ref={contextRef} className="studio-context sticky top-0 z-10 bg-white border border-[#E4E1DC] rounded-xl p-4 mb-4">
        <Link href="/events" onClick={e=>{if(dirty&&!window.confirm("Quitter sans enregistrer les modifications ?"))e.preventDefault()}} className="text-xs text-[#57534E] hover:underline">← Mes événements</Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="size-12 rounded-lg object-cover shrink-0" />
            ) : <div className="size-12 rounded-lg bg-[#F4F3EF] grid place-items-center shrink-0"><StudioIcon name="VM" /></div>}
            <div className="min-w-0">
              <h1 className="text-2xl font-bold break-words">{title.trim() || (mode==='edit'?'Modifier l’événement':'Nouvel événement')}</h1>
              <p className="text-xs text-[#57534E]">{mode==='create'?'Événement en création · non enregistré':`Modification · ${status==='published'?'Publié':status==='cancelled'?'Annulé':'Brouillon'}${dirty?' · Modifications non enregistrées':''}`}</p>
            </div>
          </div>
          <div className="studio-context-actions flex flex-wrap gap-2">
            <button type="button" className="btn btn-outline" onClick={() => navigate('studio-preview')}><StudioIcon name="AP" /> Aperçu</button>
            <button type="button" className="btn btn-primary" onClick={() => navigate('studio-publication')}>{mode==='edit'?'Enregistrer les modifications':'Enregistrement / publication'}</button>
          </div>
        </div>
      </header>
      <div className="studio-mobile-toolbar" aria-label="Navigation mobile">
        <button type="button" className="studio-mobile-sections btn btn-outline" onClick={() => sectionsDialog.current?.showModal()} aria-haspopup="dialog"><span className="studio-mobile-label"><small>Sections</small><strong>{activeLabel}</strong></span><span aria-hidden="true">⌄</span></button>
        <button type="button" className="btn btn-outline" onClick={() => navigate('studio-preview')} aria-label="Ouvrir l’aperçu"><StudioIcon name="AP" /></button>
        <button type="button" className="btn btn-primary" onClick={() => navigate('studio-publication')}>{mode==='edit'?'Enregistrer':'Publication'}</button>
      </div>
      <dialog ref={sectionsDialog} className="studio-sections-sheet" aria-label="Sections de l’événement">
        <div className="studio-sheet-header"><h2>Sections</h2><button type="button" className="btn btn-ghost" onClick={() => sectionsDialog.current?.close()} aria-label="Fermer les sections">×</button></div>
        {groups.map(group => <div key={group.title} className="studio-sheet-group">
          <p className="studio-nav-heading">{group.title}</p>
          {group.items.map(item => <button type="button" key={item.id} className="studio-nav-item" aria-current={active === item.id ? 'location' : undefined} onClick={() => navigate(item.id)}><StudioIcon name={item.short}/><span>{item.label}</span></button>)}
        </div>)}
      </dialog>
      <div className="studio-tools">
        <button type="button" className="btn btn-outline" aria-expanded={!collapsed} aria-controls="studio-navigation" onClick={() => saveLayout(!collapsed)}>
          {collapsed ? 'Déployer les sections' : 'Réduire les sections'}
        </button>
        <button type="button" className="btn btn-outline studio-preview-open" onClick={() => navigate('studio-preview')}>Afficher l’aperçu</button>
        <button type="button" className="btn btn-ghost" onClick={() => saveLayout(false, 'auto', 360)}>Réinitialiser</button>
      </div>
      <div className="studio-workspace" data-collapsed={collapsed} data-preview={preview}>
        <nav ref={navRef} id="studio-navigation" aria-label="Sections de l’événement" className="studio-navigation">
          {groups.map(group => (
            <div className="studio-nav-group" key={group.title}>
              <p className="studio-nav-heading">{group.title}</p>
              {group.items.map(item => (
                <button key={item.label} type="button" disabled={!item.id} title={item.id ? item.label : item.label + ' — à venir'}
                  aria-label={item.label} aria-current={active === item.id ? 'location' : undefined}
                  onClick={() => navigate(item.id)} className="studio-nav-item">
                  <span className="studio-nav-short flex items-center justify-center"><StudioIcon name={item.short} /></span>
                  <span className="studio-nav-label">{item.label}{!item.id && <small>À venir</small>}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div ref={editorRef} className="studio-editor">{children}</div>
        <aside id="studio-preview" className="studio-preview" aria-label="Prévisualisation indicative" style={{ '--studio-preview-size': width + 'px' } as React.CSSProperties}>
          <div className="studio-preview-heading">
            <h2>Aperçu</h2>
            <button type="button" aria-label="Masquer l’aperçu" onClick={() => saveLayout(collapsed, 'closed')}>×</button>
          </div>
          <EventLivePreview title={title} category={category} organizerName={organizerName} image={image} photos={photos} date={date} time={time} startAt={startAt} endAt={endAt} timezone={timezone} location={location} description={description} about={about} schedule={schedule} artists={artists} activities={activities} tickets={tickets} />
          <label className="studio-preview-resize">Largeur : {width} px
            <input type="range" min={320} max={460} step={10} value={width} onChange={e => saveLayout(collapsed, preview, Number(e.target.value))} />
          </label>
        </aside>
      </div>
    </div>
  )
}
