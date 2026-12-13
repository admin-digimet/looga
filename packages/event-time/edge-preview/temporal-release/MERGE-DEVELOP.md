# Integration CV01-CV10 into develop
- Previous develop: 39e2f80579e3eadb4e5b2a2d6f1c28766e4c6ed3
- Release parent: 29c3451771da0970c517520dc7ed3da6ef5eb9fe
- True two-parent merge, tested on integration/df07-cv10-develop before advancing develop.
- Identical temporal conversion/write fixes deduplicated. Preserve develop's checkout coordinator, recovery messages, scoped scan RPC and active staff check; integrate event cutoff in the UI and catalogue. Server denial is not an offline admission; rejected offline scans remain queued. Historical payments remain visible in tickets; recovery after cutoff requires further functional validation.
- No release branch, main, Supabase or production Vercel changes. Financial and scan security migration candidates remain unapproved for principal; this develop merge is not a production release.
