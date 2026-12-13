# CAT02.04 — City release candidate

Not an automatically executed migration. No remote changes authorized by this preparation.

1. Review live metadata, triggers, API dependencies and existing RLS. Record baseline counts and confirm backup/restore capability.
2. Rehearse schema and backfill in an isolated test environment. Check null/invalid values and unknown addresses. Preview backfill by replacing UPDATE with aggregate SELECT city,count(*) FROM candidates GROUP BY city; no personal data output.
3. Obtain separate approval before each remote write. Apply 01 first, then deploy compatible readers/writers only after schema verification. Apply 02 only after reviewed counts. Existing addresses and coordinates remain unchanged.
4. Verify using 03; validate anonymous and authenticated reads, organizer isolation, creation/edit, combined filters and expired-event exclusion.
5. Rollback: revert application readers/writers to legacy address behavior first. Keep the additive nullable column and constraint to preserve structured values. A physical DROP would destroy newly stored values and requires a separately approved export and migration; not included here.
6. Enforce mandatory city on new Organizer submissions in CAT02.05; database remains nullable for legacy/unknown rows and old clients. Database-level mandatory enforcement is deferred until all writers and historical rows are reconciled.

No index or performance changes. No modification to payment, scan or main. Backfill assumes a terminal comma-separated city component, optionally followed by Côte d’Ivoire; never guesses from venue name. Ambiguous or unrecognized values remain NULL.
