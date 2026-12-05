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


## I01.10.01 — Integration into feature/pro-event-studio

- Target baseline: `5c7881d3b252476b7cb5afba1fc4bd7d3285f9e4`.
- Validated L01 source: `af7ec56a1303229d39f5a443e53dd2423a768a46` (all three original commits retained).
- Exact seven-file merge: `b020a4a625c9032cda8b5151146c0acde8b2e2f9`; no runtime changes outside L01.
- CI-only follow-up: enable the login recipe on the target branch; authorize only the seven L01 paths in dashboard/events historical scope checks; pin the wallet historical perimeter to its completed baseline and add an unchanged-wallet-runtime assertion. All existing protected-path checks remain in place.
- Registration, shared auth layout, proxy, APIs, Supabase, GeniusPay, and financial runtime remain unchanged.
- No production credentials or real account creation in CI.


## I01.10.01.02 — Responsive slogan typography
User screenshot on deployed /login showed ÉVÉNEMENTS split before S. Root cause: viewport-based type size plus overflow-wrap:anywhere. Scope the width container to .ol-brand-content and scale the Syne slogan against its actual inline size. On panels over 400px target two lines; narrower panels may wrap between words (maximum three lines). Disable internal word breaks and hyphenation. Preserve all other CSS, original page markup, login behavior and other app/financial runtime. Chromium now waits for fonts, checks each word's rendered range for single-line bounds, verifies line count and overflow, captures clean and error screenshots, and retains all functional and axe assertions at twelve widths including 1649px and the 767/768 breakpoint. Historical exact L01 merge remains verified; current CSS changes limited to slogan/container rules. Three production builds remain mandatory.
