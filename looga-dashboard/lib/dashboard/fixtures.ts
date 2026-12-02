import type { DashboardEvent, DashboardSnapshot, PreviewScenario, DashboardProvider } from './model'

export const SCENARIOS: readonly { id: PreviewScenario; label: string }[] = [
  { id: 'new', label: 'Nouvel organisateur' },
  { id: 'draft', label: 'Premier brouillon' },
  { id: 'published', label: 'Publié sans vente' },
  { id: 'active', label: 'Activité régulière' },
  { id: 'imminent', label: 'Événement imminent' },
  { id: 'live', label: 'Événement en cours' },
  { id: 'payout', label: 'Reversement en attente' },
  { id: 'unavailable', label: 'Données indisponibles' },
]

/** Deterministic reference clock, UTC = Abidjan. No network, no mutations. */
export const DEMO_NOW = '2026-12-02T12:00:00Z'

function makeSnapshot(scenario: Exclude<PreviewScenario, 'unavailable'>): DashboardSnapshot {
  const first = scenario === 'new' || scenario === 'draft'
  const active = !first && scenario !== 'published'
  const event: DashboardEvent = {
    id: 'demo-event-1', title: 'Babi Music Festival',
    startsAt: scenario === 'imminent' ? '2026-12-03T19:00:00Z' : scenario === 'live' ? '2026-12-02T10:00:00Z' : '2026-12-19T19:00:00Z',
    endsAt: scenario === 'live' ? '2026-12-02T20:00:00Z' : undefined,
    status: scenario === 'draft' ? 'draft' : 'published',
    requiresScanner: true, draftComplete: scenario !== 'draft',
    capacity: 500, remaining: active ? 260 : 500, scannerCount: scenario === 'imminent' ? 0 : 2,
  }
  return {
    organizer: { name: 'Babi Events (démo)', profileComplete: !first, hasPublishedBefore: !first },
    asOf: DEMO_NOW,
    events: scenario === 'new' ? [] : active ? [event,
      { id: 'demo-event-2', title: 'Afro House Night', startsAt: '2026-12-20T20:00:00Z', status: 'published', capacity: 200, remaining: 20, scannerCount: 1 },
      { id: 'demo-event-3', title: 'Sunday Brunch', startsAt: '2026-12-27T11:00:00Z', status: 'published', capacity: 150, remaining: 115, scannerCount: null },
      { id: 'demo-event-4', title: 'Babi Live — novembre', startsAt: '2026-11-15T19:00:00Z', status: 'past', capacity: 200, remaining: 80, scannerCount: 2 },
      { id: 'demo-event-5', title: 'Babi Live — octobre', startsAt: '2026-10-20T19:00:00Z', status: 'past', capacity: 200, remaining: 100, scannerCount: 2 },
    ] : [event],
    sales: active ? [
      { id: 'demo-sale-1', eventId: event.id, confirmedAt: '2026-11-30T10:00:00Z', quantity: 240, grossXof: 1200000, organizerFeeXof: 96000, refundedXof: 0, refundedFeeXof: 0, refundedQuantity: 0, status: 'confirmed' },
      { id: 'demo-sale-2', eventId: 'demo-event-2', confirmedAt: '2026-12-01T10:00:00Z', quantity: 180, grossXof: 900000, organizerFeeXof: 72000, refundedXof: 0, refundedFeeXof: 0, refundedQuantity: 0, status: 'confirmed' },
      { id: 'demo-sale-3', eventId: 'demo-event-3', confirmedAt: '2026-12-01T11:00:00Z', quantity: 35, grossXof: 0, organizerFeeXof: 0, refundedXof: 0, refundedFeeXof: 0, refundedQuantity: 0, status: 'confirmed' },
      { id: 'demo-sale-4', eventId: 'demo-event-4', confirmedAt: '2026-11-10T10:00:00Z', quantity: 120, grossXof: 600000, organizerFeeXof: 48000, refundedXof: 0, refundedFeeXof: 0, refundedQuantity: 0, status: 'confirmed' },
      { id: 'demo-sale-5', eventId: 'demo-event-5', confirmedAt: '2026-10-10T10:00:00Z', quantity: 100, grossXof: 500000, organizerFeeXof: 40000, refundedXof: 0, refundedFeeXof: 0, refundedQuantity: 0, status: 'confirmed' },
    ] : [],
    activities: active ? [
      { id: 'demo-activity-3', category: 'team', title: 'Membre ajouté', detail: 'Agent de contrôle · Babi Music Festival', occurredAt: '2026-12-02T09:00:00Z' },
      { id: 'demo-activity-4', category: 'finance', title: 'Reversement confirmé', detail: 'Babi Live — novembre · historique fictif', occurredAt: '2026-12-02T10:30:00Z' },
      { id: 'demo-activity-5', category: 'sales', title: 'Réservation gratuite confirmée', detail: '35 billets · Sunday Brunch', occurredAt: '2026-12-01T11:00:00Z' },
      { id: 'demo-activity-6', category: 'sales', title: 'Vente confirmée', detail: '240 billets · Babi Music Festival', occurredAt: '2026-11-30T10:00:00Z' },
      { id: 'demo-activity-1', category: 'sales', title: 'Nouvelle vente', detail: 'Afro House Night', occurredAt: '2026-12-01T10:00:00Z' },
      { id: 'demo-activity-2', category: 'events', title: 'Événement publié', detail: 'Sunday Brunch', occurredAt: '2026-11-29T10:00:00Z' },
    ] : [],
    payouts: scenario === 'payout' ? [{id:'demo-payout-pending',status:'pending'}] : [],
    balance: { basis: 'net', availableXof: active ? (scenario === 'payout' ? 850000 : 1932000) : 0, lockedXof: scenario === 'payout' ? 1082000 : 0 },
  }
}

export function createDemoProvider(scenario: PreviewScenario): DashboardProvider {
  return { load: () => scenario === 'unavailable'
    ? { status: 'unavailable', source: 'demo', message: 'Indisponibilité simulée. Aucun appel au serveur.' }
    : { status: 'ready', source: 'demo', snapshot: makeSnapshot(scenario) } }
}
