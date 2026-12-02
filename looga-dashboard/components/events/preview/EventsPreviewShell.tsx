import type { ReactNode } from 'react'
import Link from 'next/link'

export default function EventsPreviewShell({ children }: { children: ReactNode }) {
  return <div className="events-preview-shell">
    <aside className="events-preview-rail" aria-label="Navigation de démonstration">
      <strong className="events-preview-brand">looga <small>PRO</small></strong>
      <nav><Link href="/events-preview">Événements</Link></nav>
      <span className="events-preview-note">Prévisualisation isolée</span>
    </aside>
    <main className="events-preview-main">
      <header className="events-preview-banner"><span>MODE DÉMONSTRATION</span><span>E14.03</span></header>
      {children}
    </main>
  </div>
}
