'use client'

import { useState, useSyncExternalStore, type ReactNode } from 'react'

const groups = [
  { title: "L'événement", items: [
    { label: 'Informations générales', id: 'studio-info', short: 'IG' },
    { label: 'Visuels et médias', id: 'studio-media', short: 'VM' },
    { label: 'Dates et horaires', id: 'studio-dates', short: 'DH' },
    { label: 'Localisation', id: 'studio-location', short: 'LO' },
    { label: 'Artistes et intervenants', id: '', short: 'AI' },
    { label: 'Programmation', id: '', short: 'PR' },
  ] },
  { title: 'La billetterie', items: [
    { label: 'Types de billets', id: 'studio-tickets', short: 'TB' },
    { label: 'Revenus et commissions', id: '', short: 'RC' },
  ] },
  { title: 'Mise en ligne', items: [
    { label: 'Prévisualisation', id: 'studio-preview', short: 'AP' },
    { label: 'Publication', id: 'studio-publication', short: 'PU' },
  ] },
]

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
  children: ReactNode
  title: string
  category: string
  image: string
  date: string
  time: string
  location: string
}

export default function EventStudioWorkspace({ children, title, category, image, date, time, location }: Props) {
  const stored = useSyncExternalStore(subscribe, snapshot, serverSnapshot)
  const [rawCollapsed, rawPreview, rawWidth] = stored.split('|')
  const collapsed = rawCollapsed === 'true'
  const preview = rawPreview === 'open' || rawPreview === 'closed' ? rawPreview : 'auto'
  const width = Math.min(460, Math.max(320, Number(rawWidth) || 360))
  const [active, setActive] = useState('studio-info')

  function saveLayout(nextCollapsed = collapsed, nextPreview = preview as 'auto' | 'open' | 'closed', nextWidth = width) {
    const next = [nextCollapsed, nextPreview, nextWidth].join('|')
    fallbackPrefs = next
    try { window.localStorage.setItem(preferenceKey, next) } catch { /* in-memory fallback */ }
    window.dispatchEvent(new Event('looga-workspace-layout'))
  }

  function navigate(id: string) {
    setActive(id)
    if (id === 'studio-preview') {
      saveLayout(collapsed, 'open')
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'nearest' }))
      return
    }
    document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }

  return (
    <div className="studio-container">
      <div className="studio-tools">
        <button type="button" className="btn btn-outline" aria-expanded={!collapsed} aria-controls="studio-navigation" onClick={() => saveLayout(!collapsed)}>
          {collapsed ? 'Déployer les sections' : 'Réduire les sections'}
        </button>
        <button type="button" className="btn btn-outline studio-preview-open" onClick={() => navigate('studio-preview')}>Afficher l’aperçu</button>
        <button type="button" className="btn btn-ghost" onClick={() => saveLayout(false, 'auto', 360)}>Réinitialiser</button>
      </div>
      <div className="studio-workspace" data-collapsed={collapsed} data-preview={preview}>
        <nav id="studio-navigation" aria-label="Sections de création" className="studio-navigation">
          {groups.map(group => (
            <div className="studio-nav-group" key={group.title}>
              <p className="studio-nav-heading">{group.title}</p>
              {group.items.map(item => (
                <button key={item.label} type="button" disabled={!item.id} title={item.id ? item.label : item.label + ' — à venir'}
                  aria-label={item.label} aria-current={active === item.id ? 'location' : undefined}
                  onClick={() => navigate(item.id)} className="studio-nav-item">
                  <span className="studio-nav-short" aria-hidden="true">{item.short}</span>
                  <span className="studio-nav-label">{item.label}{!item.id && <small>À venir</small>}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="studio-editor">{children}</div>
        <aside id="studio-preview" className="studio-preview" aria-label="Prévisualisation indicative" style={{ '--studio-preview-size': width + 'px' } as React.CSSProperties}>
          <div className="studio-preview-heading">
            <h2>Aperçu</h2>
            <button type="button" aria-label="Masquer l’aperçu" onClick={() => saveLayout(collapsed, 'closed')}>×</button>
          </div>
          <p className="studio-preview-note">Aperçu indicatif · achat désactivé</p>
          <div className="studio-preview-card">
            {image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="Visuel de l’événement" />
            ) : <div className="studio-preview-placeholder">Image de l’événement</div>}
            <div className="studio-preview-body">
              <p className="studio-preview-category">{category}</p>
              <h3>{title.trim() || 'Nouvel événement'}</h3>
              <p>{[date, time].filter(Boolean).join(' · ') || 'Date et heure à renseigner'}</p>
              <p>{location || 'Lieu à renseigner'}</p>
            </div>
          </div>
          <label className="studio-preview-resize">Largeur : {width} px
            <input type="range" min={320} max={460} step={10} value={width} onChange={e => saveLayout(collapsed, preview, Number(e.target.value))} />
          </label>
        </aside>
      </div>
    </div>
  )
}
