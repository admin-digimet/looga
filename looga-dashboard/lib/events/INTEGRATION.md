# E14 — isolated events preview
Baseline: c7a43b1de603c4ecdd809696367e72bde4d56535.
E14.01: /events-preview, scoped styles, demo-only shell, fail-closed environment guard. Existing proxy/session authentication remains intact; no new Supabase access or calls in preview modules. No links to production mutations. Existing routes and dashboard remain untouched.
Future lots: data contracts and deterministic fixtures, list, command center, studio preview, recipe. No production promotion. URL contract for future list: status=upcoming (display filter, not database status). Dashboard link integration deferred.

## E14.13 consolidation
Automated cross-module recipe covers S01–S15, totals, pagination, simulation consistency, contextual destinations and UTC calendar boundaries. Preview remains local and ephemeral: no Supabase, no production promotion. Existing secondary actions without implemented destinations are explicitly simulated; studio editing, sharing, exporting and public pages are not connected. Browser recipe still required: 360/390/768/1024/1440px; keyboard navigation, dialogs, screen reader labels, charts, overflow, all 15 scenarios, return to filtered list and live assignment/scan/withdrawal. Build success does not replace browser recipe.

## E14.14
Chromium browser recipe at 360, 390, 768, 1024 and 1440 pixels. Screenshots and JSON report uploaded by CI. The authentication proxy is moved only in the disposable CI checkout to avoid live Supabase; deployed proxy and production guard remain unchanged. Visual inspection of screenshots and authenticated deployment are separate checks.
