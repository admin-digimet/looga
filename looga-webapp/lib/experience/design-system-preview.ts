import { experienceTokens as t } from '../../../packages/event-ui/experience-tokens';
import { experienceStyles } from './design-system';
import { canOpenExperiencePreview, EXP_PREVIEW_PATH, escapeHtml, type PreviewEnvironment } from './foundation';

export const DESIGN_SYSTEM_PATH = '/experience-preview/design-system';
const CSP = [
  "default-src 'none'", "script-src 'none'", "style-src 'unsafe-inline'",
  "font-src 'self'", "connect-src 'none'", "img-src 'none'", "object-src 'none'",
  "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join('; ');

/** Exact local-only route, sharing the original EXP01.02 gate. */
export function canOpenDesignSystem(url: string, env: PreviewEnvironment): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.pathname !== DESIGN_SYSTEM_PATH) return false;
    parsed.pathname = EXP_PREVIEW_PATH;
    return canOpenExperiencePreview(parsed.href, env);
  } catch {
    return false;
  }
}
const colors = [
  ['Violet',t.color.brand.violet],['Violet profond',t.color.brand.violetDeep],
  ['Violet doux',t.color.brand.violetTint],['Action',t.color.brand.orangeAction],
  ['Accent lumineux',t.color.brand.orangeGlow],['Fond',t.color.surface.page],
  ['Panneau',t.color.surface.panel],['Texte principal',t.color.text.primary],
  ['Texte secondaire',t.color.text.secondary],
] as const;
const badges = [
  ['success','Succès'],['warning','Attention'],['danger','Erreur'],['info','Information'],['neutral','Neutre'],
] as const;
const chips = ['Ce soir','Ce week-end','Gratuit','À Abidjan'];

export function renderDesignSystem(): string {
  const swatches = colors.map(([name,hex]) => `<div class="exp-swatch"><div class="exp-color" style="--swatch:${hex}" aria-hidden="true"></div><strong>${escapeHtml(name)}</strong><p class="exp-caption exp-number">${hex}</p></div>`).join('');
  const badgeMarkup = badges.map(([tone,label]) => `<span class="exp-badge" data-tone="${tone}">${escapeHtml(label)}</span>`).join('');
  const chipMarkup = chips.map((label,index) => `<label class="exp-chip"><input type="checkbox"${index===0?' checked':''}><span>${escapeHtml(label)}</span></label>`).join('');

  return `<!doctype html><html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'none';style-src 'unsafe-inline';font-src 'self';connect-src 'none';img-src 'none';object-src 'none';base-uri 'none';form-action 'none'">
<title>Looga Experience — Design System</title><style>${experienceStyles}</style></head>
<body class="looga-experience"><main class="exp-container">
<header class="exp-header"><p class="exp-brand">Looga Experience</p><p class="exp-caption">Aperçu local · EXP01.03</p></header>
<section class="exp-hero" aria-labelledby="ds-title">
<p class="exp-caption">Fusion Looga</p>
<h1 class="exp-display" id="ds-title">Le design system</h1>
<p>Archivo pour les titres, Inter pour les informations. Une identité cohérente et des actions plus lisibles, sans modifier les parcours existants.</p>
<div class="exp-row"><a class="exp-button" data-variant="primary" href="#controles">Voir les composants</a><a class="exp-button" data-variant="secondary" href="#typographie">Voir la typographie</a></div>
</section>
<section class="exp-section" id="typographie" aria-labelledby="typo-title">
<h2 id="typo-title">Typographie</h2>
<div class="exp-grid">
<article class="exp-panel"><p class="exp-caption">Archivo · titres éditoriaux</p><p class="exp-display">Abidjan ne dort pas.</p><p class="exp-h1">À la une</p><p class="exp-h2">Événements à découvrir</p><p class="exp-h3">Une soirée à Abidjan</p></article>
<article class="exp-panel"><p class="exp-caption">Inter · texte et interface</p><p>Découvre les événements qui te ressemblent. Retrouve les dates, le lieu et le prix sans encombrer l’affiche.</p><strong class="exp-number" style="font-size:1.5rem">12 000 FCFA</strong><p class="exp-muted">Samedi · 22 h · Abidjan</p><p class="exp-caption">Informations secondaires et légendes.</p><p class="exp-caption">Caractères : É, Œ, Ç, à, é, ɛ, ɔ.</p></article>
</div>
</section>
<section class="exp-section" aria-labelledby="palette-title"><h2 id="palette-title">Palette</h2><div class="exp-panel exp-swatch-grid">${swatches}</div></section>
<section class="exp-section" id="controles" aria-labelledby="controls-title"><h2 id="controls-title">Composants</h2><div class="exp-grid">
<article class="exp-panel"><h3>Boutons</h3><div class="exp-row">
<button class="looga-ui-button" data-variant="primary" type="button" popovertarget="demo-popover">Action principale</button>
<button class="looga-ui-button" data-variant="secondary" type="button" popovertarget="demo-popover">Action secondaire</button>
<button class="exp-icon-button" type="button" popovertarget="demo-popover" aria-label="Informations"><span aria-hidden="true">i</span></button></div>
<div class="exp-row"><button class="looga-ui-button" data-variant="primary" type="button" disabled>Indisponible</button><button class="looga-ui-button" data-variant="primary" type="button" disabled aria-busy="true"><span class="looga-ui-spinner" aria-hidden="true"></span>Chargement…</button></div>
<div id="demo-popover" popover class="exp-popover"><div class="exp-stack"><h3>Action de démonstration</h3><p>Aucune demande n’a été envoyée.</p><button class="looga-ui-button" type="button" data-variant="secondary" popovertarget="demo-popover" popovertargetaction="hide">Fermer</button></div></div>
<a href="#etats" class="exp-link">Voir les états de l’interface</a></article>
<article class="exp-panel"><h3>Champs et sélecteurs</h3>
<div class="exp-field"><label for="demo-search">Rechercher</label><input class="exp-input" type="search" id="demo-search" placeholder="Concert, artiste, lieu" aria-describedby="search-help"><p id="search-help" class="exp-help">Champ d’essai sans recherche réseau.</p></div>
<div class="exp-field"><label for="demo-city">Ville</label><select class="exp-select" id="demo-city"><option>Abidjan</option><option>Assinie</option></select></div>
<div class="exp-field"><label for="demo-error">Exemple de champ en erreur</label><input class="exp-input" id="demo-error" type="email" value="exemple" aria-invalid="true" aria-describedby="demo-error-help"><p id="demo-error-help" class="exp-help exp-error">Saisis une adresse e-mail valide.</p></div>
<div class="exp-field"><label for="demo-disabled">Champ désactivé</label><input class="exp-input" id="demo-disabled" disabled value="Non disponible"></div>
</article>
<article class="exp-panel"><h3>Raccourcis</h3><div class="exp-chip-list" role="group" aria-label="Filtres d’exemple">${chipMarkup}</div><p class="exp-caption">Sélection locale uniquement, sans catalogue connecté.</p></article>
<article class="exp-panel"><h3>Badges sémantiques</h3><div class="exp-row">${badgeMarkup}</div><p class="exp-caption">Texte explicite, indépendamment de la couleur.</p></article>
</div></section>
<section class="exp-section" id="etats" aria-labelledby="states-title"><h2 id="states-title">États et feedback</h2><div class="exp-grid">
<article class="exp-panel"><h3>Chargement</h3><div aria-busy="true" role="status" class="exp-stack"><p class="exp-muted">Chargement des événements…</p><div class="looga-ui-skeleton" aria-hidden="true" style="height:6rem"></div><div class="looga-ui-skeleton" aria-hidden="true" style="width:65%;height:1.25rem"></div><div class="looga-ui-skeleton" aria-hidden="true" style="width:40%;height:1rem"></div></div></article>
<article class="looga-ui-card looga-ui-empty"><h3>Aucun résultat</h3><p class="exp-muted">Essaie d’autres critères de recherche.</p><a class="looga-ui-button" data-variant="secondary" href="#demo-search">Modifier les critères</a></article>
<article class="exp-panel"><h3>Erreur et information</h3><div class="looga-ui-status" data-tone="error"><span class="looga-ui-status-icon" aria-hidden="true">!</span><div><strong>Erreur simulée</strong><p>Impossible de charger les événements.</p></div></div><div class="looga-ui-status" data-tone="info"><span class="looga-ui-status-icon" aria-hidden="true">i</span><div><strong>Hors connexion</strong><p>Reconnecte-toi pour actualiser les informations.</p></div></div></article>
<article class="exp-panel"><h3>Accordéon</h3><details class="exp-details"><summary>Informations complémentaires</summary><p>Le contenu peut être ouvert au clavier ou au toucher.</p></details><details class="exp-details"><summary>Accessibilité</summary><p>Les contrôles conservent des libellés explicites et un focus visible.</p></details></article>
</div></section>
<section class="exp-section"><p class="exp-caption">Données fictives et contrôles locaux ; aucun compte, achat, paiement, réservation ni appel externe.</p><a class="exp-link" href="/experience-preview">Retour au socle EXP01.02</a></section>
</main></body></html>`;
}
export function createDesignSystemResponse(request: Request, env: PreviewEnvironment): Response {
  const headers = new Headers({
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store, max-age=0',
    'Content-Security-Policy': CSP,
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  });
  if (request.method !== 'GET' || !canOpenDesignSystem(request.url,env)) {
    headers.set('Content-Type','text/plain; charset=utf-8');
    return new Response('Introuvable',{status:404,headers});
  }
  return new Response(renderDesignSystem(),{status:200,headers});
}
