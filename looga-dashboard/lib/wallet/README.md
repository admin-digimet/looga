# R23.01 — Wallet foundations

Baseline: 07971a0f500b16849dd1101d164d370a71eb8485 (feature/pro-event-studio). This lot adds only a development-only server-gated route, scoped styles, and recipe controls. It does not replace /payouts or change financial logic.

- Default: blocked. The route requires NODE_ENV=development and LOOGA_WALLET_PREVIEW=1, with neither VERCEL nor VERCEL_ENV present. Production builds and hosted Vercel environments stay blocked even with the flag enabled. The existing organizer layout and auth proxy remain unchanged.
- Enable only in an isolated disposable development/CI environment. CI substitutes the existing test-only auth/data adapters in its temporary checkout; no financial endpoint, real Supabase credential, or GeniusPay operation is used. Do not enable with real credentials for recipe work.
- No sample amounts, data provider, payout action, or financial network call is included. Do not add a navigation link or production demo. Future financial fixtures belong to tests only.
- Existing GET /api/payouts is not guaranteed read-only. Do not call it from the preview; POST is also forbidden.
- Existing Dashboard and Events recipe workflows recognize only dedicated wallet paths as an additional independent scope; wallet-isolation.cjs owns the exact R23.01 changed-file list. No existing test thresholds or application paths were changed.
- Baseline evidence: dashboard-tests, events-tests and events-browser passed (198 Chromium executions). All three Vercel project statuses succeeded. Organizer Lighthouse failed on mobile Dashboard LCP median 2731.87925 ms (target 2500 ms); remaining seven groups passed per original recipe. No performance threshold is waived.
