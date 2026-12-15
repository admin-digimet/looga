// Retired DF07 sandbox. Do not forward old callback payloads into the new trust boundary.
// New integrations must use the authenticated payment handler in security/org04/edge.
Deno.serve(() => Response.json(
  { error: "Cette version du paiement est suspendue. Vérifiez vos billets avant toute nouvelle tentative." },
  { status: 410, headers: { "Cache-Control": "private, no-store" } },
))
