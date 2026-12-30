"use client";

import * as React from "react";
import { createEventUi, SharedUiProbe } from "@looga/event-ui";

const { Button, Skeleton, StatusMessage, EmptyState, Dialog } = createEventUi(React);
const colors = [
  ["Fond", "#130D1C"], ["Carte", "#24152F"], ["Surface", "#30243D"],
  ["Bordure", "#45354F"], ["Orange", "#FF5C1A"], ["Orange doux", "#FF9A70"],
  ["Titre", "#FFFFFF"], ["Texte", "#C6BCD0"], ["Secondaire", "#B9AEC7"],
  ["Succès", "#86D8B2"], ["Attention", "#FCD34D"], ["Erreur", "#FCA5A5"],
  ["Information", "#C4B5FD"], ["Premium", "#E7C875"], ["Inactif", "#81748D"],
];

export default function DesignProbe() {
  const [open, setOpen] = React.useState(false);
  const [feedback, setFeedback] = React.useState("");
  return (
    <main className="looga-event-theme fusion-probe min-h-screen p-4 sm:p-8">
      <div className="mx-auto max-w-[960px] space-y-8">
        <header className="space-y-2">
          <p className="font-bold text-[var(--looga-accent-soft)]">LOOGA · DESIGN SYSTEM · V02</p>
          <h1 className="text-3xl font-extrabold sm:text-5xl">ABIDJAN NE <span className="text-[var(--looga-accent)]">DORT PAS.</span></h1>
          <p className="text-[var(--looga-text-body)]">Aperçu technique uniquement — aucune action réelle.</p>
          <p className="text-sm text-[var(--looga-text-muted)]"><SharedUiProbe /></p>
        </header>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Palette commune</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {colors.map(([name, value]) => <div key={name} className="looga-ui-card space-y-2">
              <div className="h-12 rounded-md border border-[var(--looga-inactive)]" style={{ background: value }} />
              <p className="font-semibold">{name}</p><p className="text-xs text-[var(--looga-text-muted)]">{value}</p>
            </div>)}
          </div>
        </section>
        <section className="looga-ui-card space-y-4">
          <h2 className="text-xl font-bold">Boutons</h2>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => setOpen(true)}>Réserver · test</Button>
            <Button variant="secondary" onClick={() => setFeedback("Action secondaire testée.")}>Découvrir</Button>
            <Button variant="tertiary" onClick={() => setFeedback("Action tertiaire testée.")}>Lire la suite</Button>
            <Button disabled>Épuisé</Button>
            <Button loading loadingLabel="Vérification en cours…">Continuer</Button>
          </div>
          <p role="status" className="text-sm text-[var(--looga-text-muted)]">{feedback}</p>
        </section>
        <section className="space-y-3">
          <h2 className="text-xl font-bold">États d’interface</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatusMessage tone="success" title="Confirmation">Action de démonstration réussie.</StatusMessage>
            <StatusMessage tone="warning" title="Attention">Vérifie les informations renseignées.</StatusMessage>
            <StatusMessage tone="error" title="Erreur">Un exemple de message d’erreur.</StatusMessage>
            <StatusMessage tone="info" title="Information">Aucune transaction réelle.</StatusMessage>
          </div>
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="looga-ui-card space-y-3" role="status" aria-label="Exemple de chargement">
            <h2 className="text-xl font-bold">Chargement</h2>
            <Skeleton height={128}/><Skeleton width="80%" height={22}/><Skeleton width="55%"/><Skeleton height={48}/>
          </div>
          <EmptyState title="RIEN À L’HORIZON." description="Essaie de modifier tes filtres." action={<Button variant="secondary" onClick={() => setFeedback("Filtres de démonstration réinitialisés.")}>Réinitialiser les filtres</Button>}/>
        </section>
        <Dialog open={open} onClose={() => setOpen(false)} title="Modale de démonstration">
          <p className="mb-4 text-[var(--looga-text-body)]">Ferme cette fenêtre avec le bouton ou la touche Échap. Aucun achat n’est possible.</p>
          <Button onClick={() => setOpen(false)}>Fermer le test</Button>
        </Dialog>
      </div>
    </main>
  );
}
