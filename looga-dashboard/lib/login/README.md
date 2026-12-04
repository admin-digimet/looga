# L01.09 — Organizer login, Warm Premium
Baseline: ce7e68db6db207b2440ed206e059c6bf12b67e53; dedicated branch feature/organizer-login. L01.08 approved by user.
- L01.01 B: split desktop layout, black panel and cream form.
- L01.02 C: three feature cards (events, ticketing, revenues), no fabricated financial indicators.
- L01.03 A: Bon retour. / Retrouve ton espace organisateur.
- L01.04 B: icon fields, orange focus, password visibility, autocomplete.
- L01.05 C: orange action, registration link, recovery and assistance. Recovery and support destinations are not validated; show explicit unavailable informational text, never fake links. No password reset, mailto or new API until separately approved.
- L01.06 B: compact black header on mobile; feature cards hidden.
- L01.07 C: warm alert with generic title/detail; loading, restricted and unavailable states.
- L01.08: final prototype approved.
Implementation moves only the /login page into an independent route group, preserving its public URL and leaving the existing registration layout unchanged. The existing apiLogin, organizer-role check, Supabase token handoff and redirects remain; additionally fail closed if setSession reports an error, prevent duplicate submits and avoid displaying raw errors. No provider/proxy/permissions changes, no storage, no real credentials in CI.
CI: exact diff allowlist relative to baseline, login source contract, existing dashboard/events model suites, real three production builds, Chromium/axe checks at mobile/tablet/desktop widths with mocked failed requests; no real auth or financial calls. No merge or deployment authorization. Historical branch-specific wallet/dashboard recipes must not be weakened; reconcile their isolation allowlists only at later integration.

## L01.09.01 — Chromium selector correction
Initial run 47339447390: three Vercel statuses and three CI production builds successful; login and existing model tests passed. Browser test failed on an empty generic role=alert (Next.js route announcer), before the application alert assertion and axe checks. Scope assertion to the actual login alert and wait for the required message; retain all existing assertions, report each successful width. No runtime change or reduced acceptance criteria. Repeat full recipe.

## L01.09.02 — Support panel contrast
Run 47339744678: three Vercel statuses successful; the corrected application-alert assertion was reached and passed, then axe-core reported color-contrast on `.ol-support > div > p`. Darken only support paragraph text to #514b44 on #ebe6de (calculated contrast 6.93:1). No auth, registration, wallet, global style or acceptance threshold changes. Repeat all six widths and builds; report axe failure details without suppressing any rules.
