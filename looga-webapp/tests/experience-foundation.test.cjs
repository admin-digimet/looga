const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
  canOpenExperiencePreview, createExperiencePreviewResponse, priceLabel,
  renderExperiencePreview, escapeHtml, EXP_FIXTURES, previewTokens,
} = require('../lib/experience/foundation.ts');
const enabled = { mode: 'development', enabled: '1' };
const url = 'http://127.0.0.1:3107/experience-preview';

test('local development AND explicit flag are required', () => {
  assert.equal(canOpenExperiencePreview(url, enabled), true);
  for (const env of [{}, {mode:'development'}, {mode:'development',enabled:'0'}, {mode:'development',enabled:'true'}, {mode:'production',enabled:'1'}, {mode:'test',enabled:'1'}])
    assert.equal(canOpenExperiencePreview(url, env), false);
});

test('only loopback hosts and exact preview route are accepted', () => {
  for (const v of ['http://localhost:3107/experience-preview', 'http://[::1]:3107/experience-preview']) assert.equal(canOpenExperiencePreview(v, enabled), true);
  for (const v of ['http://example.com/experience-preview', 'http://localhost.example.com/experience-preview', 'http://192.168.1.9/experience-preview', 'https://localhost/experience-preview', 'http://localhost/', 'http://localhost/experience-preview/other', 'http://user:pass@localhost/experience-preview', 'not a url'])
    assert.equal(canOpenExperiencePreview(v, enabled), false, v);
});

test('production and unflagged response are opaque 404 without preview contents', async () => {
  for (const env of [{mode:'production', enabled:'1'}, {mode:'development'}, {}]) {
    const res = createExperiencePreviewResponse(new Request(url), env);
    assert.equal(res.status, 404);
    assert.equal(await res.text(), 'Introuvable');
    assert.match(res.headers.get('cache-control'), /no-store/);
  }
});

test('POST is never an operation of the preview', async () => {
  const res = createExperiencePreviewResponse(new Request(url,{method:'POST'}), enabled);
  assert.equal(res.status,404);
  assert.equal(await res.text(),'Introuvable');
});

test('sandbox responds with no cache, no index, strong transport restrictions', async () => {
  const res = createExperiencePreviewResponse(new Request(url), enabled);
  assert.equal(res.status,200);
  assert.match(res.headers.get('content-type'),/text\/html/);
  assert.match(res.headers.get('cache-control'),/no-store/);
  for (const directive of ["default-src 'none'", "script-src 'none'", "connect-src 'none'", "frame-ancestors 'none'", "form-action 'none'"])
    assert.ok(res.headers.get('content-security-policy').includes(directive));
  assert.match(res.headers.get('x-robots-tag'),/noindex/);
  assert.equal(res.headers.get('x-frame-options'),'DENY');
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.match(res.headers.get('permissions-policy'),/payment=\(\)/);
});

test('all data are frozen and synthetic; unknown price is not free', () => {
  assert.ok(Object.isFrozen(EXP_FIXTURES));
  for (const f of EXP_FIXTURES) {
    assert.ok(Object.isFrozen(f));
    assert.match(f.title,/démonstration/);
    assert.match(f.venue,/fictif/);
  }
  assert.equal(priceLabel({...EXP_FIXTURES[0],price:null}),'Prix non renseigné');
  assert.equal(priceLabel({...EXP_FIXTURES[0],price:0}),'Gratuit');
  for (const p of [-1,0.5,Infinity,NaN]) assert.equal(priceLabel({...EXP_FIXTURES[0],price:p}),'Prix non renseigné');
  assert.equal(priceLabel(EXP_FIXTURES[1]),'Indisponible');
});

test('HTML escaping prevents injection from fixture text', () => {
  assert.equal(escapeHtml('<script>"&\'</script>'),'&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;');
});

test('preview has accessible headings and genuine native controls, no live calls', () => {
  const html = renderExperiencePreview();
  assert.match(html, /<html lang="fr">/);
  assert.match(html, /<h1[^>]*>Fondations de Looga Experience<\/h1>/);
  assert.equal((html.match(/<details>/g)||[]).length,3);
  assert.match(html,/données fictives/);
  assert.doesNotMatch(html, /<script\b|<form\b|<iframe\b|<(?:img|link)\b|https?:\/\/|fetch\(|XMLHttpRequest|navigator\.|localStorage|sessionStorage/i);
  assert.match(html,/prefers-reduced-motion/);
});

test('only EXP-scoped colors; no global style or new package dependency', () => {
  const html=renderExperiencePreview();
  assert.equal(previewTokens.violet,'#622CBD');
  assert.equal(previewTokens.orange,'#BF4119');
  assert.match(html,/--exp-violet:/);
  assert.doesNotMatch(html,/@import|@font-face|--looga-event-|--font-sans/);
});

test('route handler is dynamic, node-only and imports only the pure local foundation', () => {
  const route = fs.readFileSync(path.join(__dirname,'../app/experience-preview/route.ts'),'utf8');
  assert.match(route,/export const dynamic = 'force-dynamic'/);
  assert.match(route,/export const runtime = 'nodejs'/);
  assert.match(route,/process\.env\.LOOGA_EXP_PREVIEW_ENABLED/);
  assert.match(route,/process\.env\.NODE_ENV/);
  assert.deepEqual([...route.matchAll(/^import.*from ['"]([^'"]+)['"]/gm)].map(x=>x[1]),['../../lib/experience/foundation']);
  const lib = fs.readFileSync(path.join(__dirname,'../lib/experience/foundation.ts'),'utf8');
  assert.doesNotMatch(lib,/^import\s/m);
  assert.doesNotMatch(lib,/\b(fetch|localStorage|sessionStorage|XMLHttpRequest)\s*\(/);
});
