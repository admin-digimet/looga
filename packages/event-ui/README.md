# Looga event-ui

V01 source-sharing probe for looga-webapp and looga-dashboard.
Both apps resolve @looga/event-ui to this directory through tsconfig paths.
No root workspace, dependency upgrades, backend imports or database changes.
The /visual-probe routes are temporary compilation and Tailwind checks; remove
them before release. A successful build of both apps is required before V02.
V01 deliberately avoids external runtime imports in the shared source.
Before introducing JSX, hooks or icon libraries, verify their resolution from
shared source with each app's own installed dependencies (and no duplicate React).
For Vercel app-specific root directories, the build must include repository
files outside the configured Root Directory.
