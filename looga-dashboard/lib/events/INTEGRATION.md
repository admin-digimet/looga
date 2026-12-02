# E14 — isolated events preview
Baseline: c7a43b1de603c4ecdd809696367e72bde4d56535.
E14.01: /events-preview, scoped styles, demo-only shell, fail-closed environment guard. Existing proxy/session authentication remains intact; no new Supabase access or calls in preview modules. No links to production mutations. Existing routes and dashboard remain untouched.
Future lots: data contracts and deterministic fixtures, list, command center, studio preview, recipe. No production promotion. URL contract for future list: status=upcoming (display filter, not database status). Dashboard link integration deferred.
