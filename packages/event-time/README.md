# DF07.02 — Event time

Dependency-free TypeScript module, isolated from all applications. Canonical timestamps use ISO 8601 with an explicit offset; missing start can fall back to legacy date/time in Africa/Abidjan. Missing end is never inferred. Duration is milliseconds. Ambiguous/nonexistent local times are rejected. Search periods use the market timezone, Friday 18:00 through Monday 00:00 for weekend, rolling seven days and one calendar month (clamped at month-end). Bounds are inclusive gte / exclusive lt. Publication status and temporal state should remain separate in consumers; draft/cancelled override the displayed lifecycle, legacy past does not override timestamps.

From this directory, with TypeScript 5 and Node installed:
```sh
tsc --strict --target ES2017 --lib ESNext,DOM --module commonjs --outDir build *.ts
node --test event-time.test.cjs
```
Do not commit build output. No application imports changed; no Supabase or Edge Function changes. DF07.01 reserves: complete repository scan, indirect SQL dependencies and deployment parity remain to verify. Integration and app builds are deferred to later lots.