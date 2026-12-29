/**
 * EXP01.02 — Foundation-only preview.
 * Deliberately independent of app/layout, React providers, app stores and API.
 * All data below is synthetic. EXP01.03 owns the production-ready DS.
 */

export type PreviewEnvironment = Readonly<{
  mode?: string;
  enabled?: string;
}>;

export type Fixture = Readonly<{
  title: string;
  venue: string;
  state: 'available' | 'unavailable';
  price: number | null;
}>;

export const EXP_PREVIEW_PATH = '/experience-preview';
export const EXP_FIXTURES: readonly Fixture[] = Object.freeze([
  Object.freeze({ title: 'Concert de démonstration', venue: 'Lieu fictif · Abidjan', state: 'available' as const, price: 5000 }),
  Object.freeze({ title: 'Rencontre de démonstration', venue: 'Lieu fictif · Abidjan', state: 'unavailable' as const, price: null }),
]);

export const previewTokens = Object.freeze({
  page: '#F8F7FA',
  panel: '#FFFFFF',
  surface: '#F0EDF1',
  ink: '#261B31',
  muted: '#665B70',
  violet: '#622CBD',
  violetDeep: '#351850',
  violetTint: '#F1E9FF',
  orange: '#BF4119',
  orangeHover: '#A93715',
  orangeActive: '#8E2B10',
  border: '#82758D',
});

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const CSP = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  "connect-src 'none'",
  "img-src 'none'",
  "font-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

/** A defense-in-depth gate. Bind the dev server to 127.0.0.1; host
 * checking is not client authentication and must not be used as such. */
export function canOpenExperiencePreview(url: string, env: PreviewEnvironment): boolean {
  if (env.mode !== 'development' || env.enabled !== '1') return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' &&
      LOOPBACK_HOSTS.has(parsed.hostname) &&
      parsed.pathname === EXP_PREVIEW_PATH &&
      !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[char];
  });
}

export function priceLabel(fixture: Fixture): string {
  if (fixture.state === 'unavailable') return 'Indisponible';
  if (fixture.price === null || !Number.isSafeInteger(fixture.price) || fixture.price < 0) return 'Prix non renseigné';
  if (fixture.price === 0) return 'Gratuit';
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 }).format(fixture.price) + ' FCFA';
}

const css = `
.exp-foundation {
  --exp-page: ${previewTokens.page}; --exp-panel: ${previewTokens.panel};
  --exp-surface: ${previewTokens.surface}; --exp-ink: ${previewTokens.ink};
  --exp-muted: ${previewTokens.muted}; --exp-violet: ${previewTokens.violet};
  --exp-violet-deep: ${previewTokens.violetDeep}; --exp-violet-tint: ${previewTokens.violetTint};
  --exp-action: ${previewTokens.orange}; --exp-border: ${previewTokens.border};
  margin: 0; color: var(--exp-ink); background: var(--exp-page);
  font: 16px/1.5 system-ui, sans-serif; color-scheme: light; min-height: 100dvh;
}
.exp-foundation *, .exp-foundation *::before, .exp-foundation *::after { box-sizing: border-box; }
.exp-foundation .exp-shell { max-width: 1060px; padding: 24px clamp(16px, 4vw, 42px) 50px; margin: 0 auto; }
.exp-foundation .exp-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--exp-surface); }
.exp-foundation .exp-wordmark { margin: 0; color: var(--exp-violet); font-weight: 800; font-size: 26px; letter-spacing: -1.1px; }
.exp-foundation .exp-local { font-size: 13px; font-weight: 600; color: var(--exp-muted); }
.exp-foundation .exp-intro { padding: 34px 0 26px; }
.exp-foundation h1 { margin: 0 0 8px; font-size: clamp(28px, 4vw, 44px); letter-spacing: -.9px; line-height: 1.12; }
.exp-foundation h2 { margin: 0 0 12px; font-size: 19px; line-height: 1.3; }
.exp-foundation p { margin: 0; overflow-wrap: anywhere; }
.exp-foundation .exp-copy { color: var(--exp-muted); max-width: 64ch; }
.exp-foundation .exp-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; }
.exp-foundation .exp-panel { min-width: 0; padding: 20px; background: var(--exp-panel); border-radius: 14px; border: 1px solid #E3DEE6; }
.exp-foundation .exp-list { display: grid; gap: 0; list-style: none; padding: 0; margin: 0; }
.exp-foundation .exp-fixture { display: grid; grid-template-columns: minmax(0,1fr) auto; align-items: center; gap: 12px; padding: 14px 0; border-bottom: 1px solid var(--exp-surface); }
.exp-foundation .exp-fixture:last-child { border: 0; padding-bottom: 0; }
.exp-foundation .exp-title { font-weight: 650; overflow-wrap: anywhere; }
.exp-foundation .exp-muted { font-size: 13px; color: var(--exp-muted); }
.exp-foundation .exp-price { font-size: 14px; color: var(--exp-violet-deep); font-weight: 650; text-align: right; }
.exp-foundation details { border-top: 1px solid var(--exp-surface); }
.exp-foundation details:first-of-type { border-top: 0; }
.exp-foundation summary { cursor: pointer; min-height: 44px; padding: 11px 3px; font-weight: 600; color: var(--exp-violet-deep); }
.exp-foundation summary:focus-visible, .exp-foundation a:focus-visible { outline: 3px solid var(--exp-violet); outline-offset: 3px; border-radius: 4px; }
.exp-foundation .exp-state { padding: 4px 3px 16px; color: var(--exp-muted); font-size: 14px; }
.exp-foundation .exp-note { margin-top: 22px; padding: 15px 18px; background: var(--exp-violet-tint); color: var(--exp-violet-deep); border-radius: 10px; font-size: 14px; }
@media (max-width: 700px) { .exp-foundation .exp-grid { grid-template-columns: minmax(0, 1fr); gap: 14px; } .exp-foundation .exp-intro { padding: 26px 0 22px; } }
@media (max-width: 360px) { .exp-foundation .exp-fixture { grid-template-columns: minmax(0,1fr); gap: 3px; } .exp-foundation .exp-price { text-align: left; } }
@media (prefers-reduced-motion: reduce) { .exp-foundation *, .exp-foundation *::before, .exp-foundation *::after { scroll-behavior: auto !important; animation: none !important; transition: none !important; } }
`;

export function renderExperiencePreview(): string {
  const fixtureRows = EXP_FIXTURES.map((fixture) => `
    <li class="exp-fixture">
      <div><p class="exp-title">${escapeHtml(fixture.title)}</p><p class="exp-muted">${escapeHtml(fixture.venue)}</p></div>
      <p class="exp-price">${escapeHtml(priceLabel(fixture))}</p>
    </li>`).join('');
  return `<!doctype html>
<html lang="fr"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'none';style-src 'unsafe-inline';connect-src 'none';img-src 'none';font-src 'none';object-src 'none';base-uri 'none';form-action 'none'">
<title>Looga Experience — Aperçu technique</title><style>${css}</style></head>
<body class="exp-foundation"><main class="exp-shell">
<header class="exp-header"><p class="exp-wordmark">looga.</p><p class="exp-local">EXP01.02 · Aperçu local isolé</p></header>
<section class="exp-intro" aria-labelledby="intro-title"><h1 id="intro-title">Fondations de Looga Experience</h1><p class="exp-copy">Prévisualisation technique avec données fictives, sans connexion au catalogue, au compte ou à la billetterie.</p></section>
<div class="exp-grid">
  <section class="exp-panel" aria-labelledby="fixture-title"><h2 id="fixture-title">Données de démonstration</h2><ul class="exp-list">${fixtureRows}</ul></section>
  <section class="exp-panel" aria-labelledby="states-title"><h2 id="states-title">États de recette</h2>
    <details><summary>Chargement</summary><p class="exp-state">Les événements sont en cours de chargement.</p></details>
    <details><summary>Aucun résultat</summary><p class="exp-state">Aucun événement ne correspond à cette sélection.</p></details>
    <details><summary>Erreur simulée</summary><p class="exp-state">Impossible de charger les événements. Aucun appel réseau n’est effectué dans cet aperçu.</p></details>
  </section>
</div>
<p class="exp-note">Aucun achat, compte, QR code ou envoi réel n’est disponible dans cette prévisualisation. La typographie définitive et les composants seront intégrés dans EXP01.03.</p>
</main></body></html>`;
}

export function createExperiencePreviewResponse(request: Request, env: PreviewEnvironment): Response {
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
  if (request.method !== 'GET' || !canOpenExperiencePreview(request.url, env)) {
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response('Introuvable', { status: 404, headers });
  }
  return new Response(renderExperiencePreview(), { status: 200, headers });
}
