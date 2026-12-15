import type { NextRequest } from 'next/server'
import { deny, guarded, input, reply, uuid } from '@/lib/team-server'

export const dynamic = 'force-dynamic'

export function GET(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    const { data, error } = await db.rpc('org05_list')
    if (error?.code === '42501') deny(403)
    if (error || !Array.isArray(data)) deny(503)
    return reply({ invitations: data })
  })
}

export function PATCH(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    // Cookie-authenticated mutations must originate from this application.
    if (req.headers.get('origin') !== req.nextUrl.origin) deny(403)
    if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) deny(422)
    const { id, version } = await input(req, ['id', 'version'])
    if (!uuid(id) || typeof version !== 'number' || !Number.isSafeInteger(version) || version < 1 || version > 2147483647) deny(422)
    const { data, error } = await db.rpc('org05_cancel', { p_id: id, p_version: version })
    if (error?.code === '42501') deny(403)
    if (error?.code === '40001') deny(409, 'Invitation modifiée. Actualise avant de réessayer.')
    if (error || !data || data.id !== id || data.status !== 'cancelled') deny(503)
    return reply(data)
  })
}
