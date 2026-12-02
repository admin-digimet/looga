# Looga event-ui

Shared source module for looga-webapp and looga-dashboard.
Both apps resolve @looga/event-ui via tsconfig paths; no root workspace or backend imports.

## V02
- Import styles/index.css in each app's global stylesheet.
- Wrap public event presentation in .looga-event-theme. Existing admin styles are unchanged.
- Create primitives once per host module with createEventUi(React), using that app's React runtime.
- The temporary /visual-probe route demonstrates tokens and primitives; remove it before release.
- No external icon library or additional React installation is required.

Vercel must include source files outside each app's Root Directory.
Both builds and both preview routes must be verified before proceeding.
V03 will extend responsive layout and overlay behavior.
