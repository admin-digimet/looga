import type { NextRequest } from 'next/server'
import { guarded, input, reply, deny, uuid } from '@/lib/team-server'

export function GET(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    const { data, error } = await db.rpc('org06_board')
    if (error?.code === '42501') deny(403)
    if (error || !data) deny(503)
    return reply(data)
  })
}
export function POST(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    if (
      req.headers.get('origin') !== req.nextUrl.origin ||
      req.headers.get('content-type')?.split(';')[0] !== 'application/json'
    )
      deny(403)
    const { operation, items } = await input(req, ['operation', 'items'])
    if (
      typeof operation !== 'string' ||
      !['create', 'edit', 'remove'].includes(operation) ||
      !Array.isArray(items) ||
      !items.length ||
      items.length > 100
    )
      deny(422)
    for (const row of items) {
      if (
        !row ||
        !uuid(row.agent) ||
        !uuid(row.event) ||
        Object.keys(row).some((k) => !['event', 'agent', 'start', 'end', 'revision'].includes(k))
      )
        deny(422)
      if (operation === 'create' ? row.revision !== undefined : !uuid(row.revision)) deny(422)
      for (const value of [row.start, row.end])
        if (
          value != null &&
          (operation === 'remove' ||
            typeof value !== 'string' ||
            !value.endsWith('Z') ||
            !Number.isFinite(Date.parse(value)))
        )
          deny(422)
    }
    const { data, error } = await db.rpc('org06_change', { operation, items })
    if (error || !data) deny(503)
    if (data.ok !== true) {
      if (data.reason === 'invalid') deny(422, 'Vérifie les dates et les doublons dans la sélection.')
      if (data.reason === 'conflict') deny(409, 'Affectation existante ou modifiée. Actualise la liste.')
      deny(403, 'Agent inactif, événement indisponible ou accès refusé.')
    }
    return reply(data)
  })
}
