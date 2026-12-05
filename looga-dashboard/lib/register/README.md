# I01.10.02 — Isolation et référence technique

Baseline: `4fdc4646cb82c525fe828d791a60f56386c9d878` on feature/pro-event-studio, validated L01 typography fix. Do not modify /register, L01, wallet, APIs, Supabase, GeniusPay, other apps or shared styling. No real registration, credentials, OTP, storage, payment, or account creation. This lot is deliberately a foundation only; model and final UI follow in .03/.04.

Route: /register-preview, independent route group. The exact path is the only proxy exception; all other paths use the original proxy unchanged. Both proxy and page fail closed unless NODE_ENV=development, LOOGA_REGISTER_PREVIEW=1, VERCEL and VERCEL_ENV absent, and hostname loopback. The proxy returns 404 without auth when disabled; page has independent guard and noindex metadata. No navigation link is added. Run the local server bound to loopback:

```sh
cd looga-dashboard
LOOGA_REGISTER_PREVIEW=1 npm run dev -- --webpack --hostname 127.0.0.1
```

Open http://127.0.0.1:3000/register-preview. PowerShell: set `$env:LOOGA_REGISTER_PREVIEW = '1'` before running the same npm command. Do not enable on shared servers. Hosted previews and production builds remain unavailable, even with opt-in.

CI: register-isolation tests validate the exact lot perimeter, unchanged protected runtime, original proxy logic after removing the single authorized branch, environment/path allowlist, server guard, scoped styles and lack of forms/transport. Dedicated HTTP recipe exercises development disabled/enabled, hosted simulation and production denial even with opt-in. Existing login recipe still runs three production builds plus L01/browser and wallet/dashboard/events models. The two cumulative historical CI allowlists are updated only for these exact new paths and the exact proxy exception; historical wallet controls are retained. No performance threshold changes. Historical Lighthouse reservations remain separate from this lot.

## I01.10.03 — Pure registration model

Incremental baseline: 2aad3f94c3a02ef1e528fa7baa7f8d5310debed3. No change to page, proxy, CSS or existing routes. The in-memory draft has three ordered stages (profile, organization, security). Five personal fields, four organization fields, two password inputs and one mandatory unchecked terms flag. Dial code and national number jointly represent one phone. Country code CI and dial +225 default; no selected organizer type by default. No personal location, logo, description, sector, social links, identity documents, phone verification, 2FA or CAPTCHA at registration. Phone and identity verification before first payout remain separate future work, subject to provider/regulatory review.

The model validates Gregorian DOB and age on an explicitly supplied calendar date, basic email syntax, phone format (not ownership), organization type/public name/country/city, password length (12 minimum / 16 recommended, Unicode code points), matching confirmation and terms flag. Country values are two-letter format only until the actual country list is approved in .07. International phone formatting/country numbering plans are provisional until .05; no carrier lookup or real verification. Leap-day birthday uses March 1 in a non-leap year for the simulation; verify legal policy in .13. No compromised-password check yet. The flag represents demo acceptance, not real contractual evidence. Legal versions and records remain .13.

Email verification is an address-bound pending/verified simulation contract with challenge id. Editing the email invalidates proof; replacing a challenge invalidates older results. The adapter interface has no implementation in this lot. OTP generation, expiry, resend cooldown, attempt limits and global rate limits are not implemented here; constants record validated/proposed policy (6 digits, 600s, 60s, 5 attempts). The .06 simulation adapter will implement the local behavior; .13 must implement server-authoritative real verification. No OTP sent, no sessions or persistence. Navigation preserves the draft and blocks bypass of required stages. Completion revalidates all fields and returns only a simulated welcome projection (first name, public name, initials), never a real account or auth token. No actual data entry UI yet. Subsequent UI must use fictitious data and avoid persistent storage, analytics and logs containing personal details or passwords.

Exact .02 history and new .03 perimeter are checked separately; HTTP guard tests and three existing production builds remain mandatory. No threshold changes.

## I01.10.03 closure

CI 47512074768/47512074790/47512074772 passed; Events Browser and Wallet Foundations passed. Historical Lighthouse threshold failures remain; Events route measured 2676 ms (previous 2371 ms) and dashboard 2544 ms. The increment only added unused pure registration modules, test/documentation/CI files: no shared runtime changed. Functional closure with measurement reservation; repeat on .04 without changing budgets.

## I01.10.04 — Warm Premium shell

Baseline 0085d9b0c370eb5a4ca58f5cdb9cc5b99c642176. Approved desktop split with black brand panel and cream form panel, exact I01.02 slogan and three numbered promises, Syne/DM Sans, I01.03 heading, non-interactive 3-step indicator driven by initialRegisterState().stage, placeholder for next lot, disabled orange Continue with explanatory note, plain link to existing /login (no prefetch). Mobile stacks the compact black header and hides origin badge, description, promises and footer. Slogan scales against actual panel width; no internal word break. All selectors scoped to .or-register-preview. The server page keeps the exact same guard and noindex. No forms, inputs, real requests, OTP, account creation, auth changes or persistence. The CTA is deliberately disabled until .05. Existing route /register is untouched. Browser checks in local opt-in dev cover 12 widths (320–1920), layout, word geometry, step semantics, disabled CTA, link, no remote calls, axe and screenshots; production and hosted opt-in remain blocked. Exact incremental scope plus original protected runtime checks and all three builds preserved. No performance budget changes.
