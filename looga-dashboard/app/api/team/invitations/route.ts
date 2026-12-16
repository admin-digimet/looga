import { createAdminClient } from '@/lib/supabase/server'
import { secret, hash, validRequest } from '@/lib/invitations/invitation-server'
import { dispatch, mailReady } from '@/lib/invitations/invitation-mail'
import type { NextRequest } from 'next/server'
import { deny, guarded, input, reply, uuid } from '@/lib/team-server'

export const dynamic = 'force-dynamic'

export function GET(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    const { data, error } = await db.rpc('org05_list')
    if (error?.code === '42501') deny(403,'Vérifie ta session et l’approbation de ton organisation.')
    if (error || !Array.isArray(data)) deny(503)
    return reply({ invitations: data })
  })
}

export function PATCH(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    // Cookie-authenticated mutations must originate from this application.
    if (!validRequest(req)) deny(403,'Origine non autorisée. Utilise le lien officiel de cette application.')
    const { id, version } = await input(req, ['id', 'version'])
    if (
      !uuid(id) ||
      typeof version !== 'number' ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      version > 2147483647
    )
      deny(422)
    const { data, error } = await db.rpc('org05_cancel', { p_id: id, p_version: version })
    if (error?.code === '42501') deny(403,'Vérifie ta session et l’approbation de ton organisation.')
    if (error?.code === 'PT409') deny(409, 'Invitation modifiée. Actualise avant de réessayer.')
    if (error || !data || data.id !== id || data.status !== 'cancelled') deny(503)
    return reply(data)
  })
}

export function POST(req: NextRequest) {
  return guarded(req, async ({ db }) => {
    if (!validRequest(req)) deny(403,'Origine non autorisée. Utilise le lien officiel de cette application.')
    const body = await req.json().catch(() => null),
      request = req.headers.get('Idempotency-Key')
    if (!uuid(request) || !body || typeof body !== 'object' || Array.isArray(body)) deny(422)
    const resend = body.action === 'resend'
    if (
      (!resend && body.action !== 'create') ||
      Object.keys(body).sort().join(',') !==
        (resend ? 'action,email,id,name,version' : 'action,email,name')
    )
      deny(422)
    if (
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.length > 200 ||
      /[\x00-\x1f]/.test(body.name) ||
      typeof body.email !== 'string' ||
      body.email.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(body.email) ||
      (resend &&
        (!uuid(body.id) ||
          !Number.isSafeInteger(body.version) ||
          body.version < 1 ||
          body.version > 2147483647))
    )
      deny(422)
    const token = secret(),
      p_hash = hash(token)
    const { data, error } = await db.rpc('org05_issue', {
      p_name: body.name,
      p_email: body.email,
      p_request: request,
      p_hash,
      p_existing: resend ? body.id : null,
      p_version: resend ? body.version : null,
    })
    if (error?.code === '42501') deny(403,'Vérifie ta session et l’approbation de ton organisation.')
    if (error?.code === 'P0001')
      return reply(
        { error: 'Limite atteinte. Attends au moins une minute avant le prochain envoi.' },
        429,
      )
    if (error?.code === 'PT409') deny(409, 'Invitation existante ou modifiée. Actualise la liste.')
    if (error?.code === '22023') deny(422)
    if (error || !uuid(data?.id)) deny(503)
    if (data.dispatch !== true) return reply({ ok: true, delivery: data.delivery, replay: true })
    if (!mailReady()) return reply({ ok: true, delivery: 'not_sent' }, 201)
    const admin = createAdminClient()
    const mark = (p_state: string) => admin.rpc('org05_delivery', { p_hash, p_state })
    const claim = await mark('claim')
    if (claim.error || !claim.data?.email) deny(503, 'Envoi non confirmé. Actualise la liste.')
    const delivery = await dispatch(claim.data.email, claim.data.organization, token, request)
    if (delivery !== 'unknown') {
      const recorded = await mark(delivery)
      if (recorded.error || !recorded.data) return reply({ ok: true, delivery: 'unknown' })
    }
    return reply({ ok: true, delivery }, 201)
  })
}
