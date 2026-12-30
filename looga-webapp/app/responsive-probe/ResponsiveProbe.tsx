"use client";

import * as React from "react";
import { createEventUi, layoutForWidth } from "@looga/event-ui";

const { Button, Dialog } = createEventUi(React);
const sizes = [320, 390, 767, 768, 820, 1023, 1024, 1440] as const;
const sections = ["À propos", "Dates", "Artistes", "Programme", "Galerie", "Lieu", "Billets"];

export default function ResponsiveProbe() {
  const [width, setWidth] = React.useState<number | null>(null);
  const [actual, setActual] = React.useState(0);
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(0);
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setActual(Math.round(node.getBoundingClientRect().width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const expected = layoutForWidth(actual);
  return (
    <main className="looga-event-theme fusion-probe min-h-screen">
      <header className="p-4 space-y-3 border-b border-[var(--looga-event-border)]">
        <p className="text-sm font-bold text-[var(--looga-accent-soft)]">LOOGA · RESPONSIVE · V03</p>
        <h1 className="text-2xl font-bold">Test des dimensions</h1>
        <p className="text-sm">Données fictives. Aucun achat réel. Le défilement horizontal du cadre de test est volontaire pour les formats plus larges que ton écran.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant={width === null ? "primary" : "secondary"} onClick={() => setWidth(null)}>Automatique</Button>
          {sizes.map(size => <Button key={size} variant={width === size ? "primary" : "secondary"} onClick={() => setWidth(size)}>{size} px</Button>)}
        </div>
        <p role="status" className="text-sm">Largeur réelle : {actual} px · {expected.columns} colonne(s) · Hero {expected.hero} · Marges {expected.margin} px · {expected.booking === "sidebar" ? "Réservation latérale" : "Réservation en bas"}</p>
        <a href="/visual-probe" className="text-[var(--looga-accent-soft)] underline">Revoir le Design System V02</a>
      </header>
      <div className="looga-device-preview">
        <div ref={ref} className="looga-layout-root" data-preview={width === null ? undefined : "true"} style={width === null ? undefined : { width }}>
          <div className="looga-detail-page" data-overlay-open={open}>
            <div className="looga-layout-shell space-y-6 py-6">
              <h2 className="text-xl font-bold">Grille événementielle</h2>
              <div className="looga-event-grid">
                {[1,2,3].map(n => <article key={n} className="looga-ui-card space-y-3">
                  <div className="looga-card-media grid place-items-center text-[var(--looga-text-muted)]">16:10</div>
                  <h3 className="font-bold break-words">Événement de test {n}</h3>
                  <p className="text-sm">Abidjan · 19 décembre</p>
                  <Button onClick={() => setOpen(true)}>Réserver · Test</Button>
                </article>)}
              </div>
              <div className="looga-hero-media grid place-items-center text-[var(--looga-text-muted)]">Hero · {expected.hero}</div>
              <h2 className="text-2xl font-bold">Babi Music Festival — démonstration</h2>
              <nav className="looga-section-nav" aria-label="Sections de démonstration">
                {sections.map((name,i) => <a key={name} href={"#v03-section-"+i} aria-current={active === i ? "location" : undefined} onClick={() => setActive(i)}>{name}</a>)}
              </nav>
              <div className="looga-detail-layout">
                <div className="space-y-4">
                  {sections.map((name,i) => <section id={"v03-section-"+i} key={name} className="looga-ui-card min-h-[120px] space-y-2">
                    <h3 className="text-lg font-bold">{name}</h3>
                    <p className="text-[var(--looga-text-body)]">Contenu de démonstration — les véritables sections seront développées dans les lots suivants.</p>
                  </section>)}
                </div>
                <aside className="looga-booking-desktop looga-ui-card space-y-3">
                  <p className="text-sm">Dès</p><p className="text-xl font-bold">7 500 FCFA</p>
                  <Button onClick={() => setOpen(true)}>Réserver · Test</Button>
                </aside>
              </div>
            </div>
            <div className="looga-booking-mobile">
              <div><p className="text-xs">Dès</p><p className="font-bold">7 500 FCFA</p></div>
              <Button onClick={() => setOpen(true)}>Réserver · Test</Button>
            </div>
          </div>
        </div>
      </div>
      <Dialog presentation="sheet" open={open} onClose={() => setOpen(false)} title="Réservation de test">
        <p className="mb-4">Sur un navigateur mobile, cette fenêtre s’ouvre en bas de l’écran. Sur ordinateur, elle est centrée. Aucun achat réel.</p>
        <Button onClick={() => setOpen(false)}>Fermer</Button>
      </Dialog>
    </main>
  );
}
