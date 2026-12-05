# I01.10.02 — Isolation et référence technique

Baseline: `4fdc4646cb82c525fe828d791a60f56386c9d878` on feature/pro-event-studio, validated L01 typography fix. Do not modify /register, L01, wallet, APIs, Supabase, GeniusPay, other apps or shared styling. No real registration, credentials, OTP, storage, payment, or account creation. This lot is deliberately a foundation only; model and final UI follow in .03/.04.

Route: /register-preview, independent route group. The exact path is the only proxy exception; all other paths use the original proxy unchanged. Both proxy and page fail closed unless NODE_ENV=development, LOOGA_REGISTER_PREVIEW=1, VERCEL and VERCEL_ENV absent, and hostname loopback. The proxy returns 404 without auth when disabled; page has independent guard and noindex metadata. No navigation link is added. Run the local server bound to loopback:

```sh
cd looga-dashboard
LOOGA_REGISTER_PREVIEW=1 npm run dev -- --webpack --hostname 127.0.0.1
```

Open http://127.0.0.1:3000/register-preview. PowerShell: set `$env:LOOGA_REGISTER_PREVIEW = '1'` before running the same npm command. Do not enable on shared servers. Hosted previews and production builds remain unavailable, even with opt-in.

CI: register-isolation tests validate the exact lot perimeter, unchanged protected runtime, original proxy logic after removing the single authorized branch, environment/path allowlist, server guard, scoped styles and lack of forms/transport. Dedicated HTTP recipe exercises development disabled/enabled, hosted simulation and production denial even with opt-in. Existing login recipe still runs three production builds plus L01/browser and wallet/dashboard/events models. The two cumulative historical CI allowlists are updated only for these exact new paths and the exact proxy exception; historical wallet controls are retained. No performance threshold changes. Historical Lighthouse reservations remain separate from this lot.
