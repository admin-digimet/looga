# DF07 — Edge Function candidate (not deployed)

Exact anchors checked against the principal project's active versions: events v4, tickets v4, scan v4, payment v8. Auth v6 is unchanged. No complete source files, credentials, API tokens, or user data are included.

Download the four functions into a disposable local Supabase CLI tree, verify the recorded archive versions and hashes, then run `node packages/event-time/edge-preview/prepare-edge.cjs <local supabase/functions>`. Inspect the resulting diff, type-check the four Deno bundles, and run tests against an isolated test project before any production deployment. The script never contacts Supabase or invokes GeniusPay.

Changes: events dual write and read filters; tickets/payment select and cutoff at known end (only new purchase/init, not payment webhook); scan list retains ongoing events over midnight. Existing security and financial logic is not intentionally changed. Unknown end remains compatible until publication constraints are explicitly migrated. The free-ticket RPC and any concurrent purchase race require separate database review. Keep legacy columns and allow rollback to current functions during compatibility phase. Do not deploy or drop fields without approval.
