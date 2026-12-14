import type { NextRequest } from 'next/server'
import {
  agent,
  deny,
  detail,
  guarded,
  input,
  reply,
  staffProfile,
  type Params,
} from '@/lib/team-server'
import { permits } from '@/lib/team/live-access'

export function GET(req: NextRequest, { params }: Params) {
  return guarded(req, async (ctx) => reply(await detail(ctx, (await params).id)))
}
export function PATCH(req: NextRequest, { params }: Params) {
  return guarded(req, async (ctx) => {
    const { actor, db } = ctx,
      { id } = await params
    const { is_active } = await input(req, ['is_active'])
    if (typeof is_active !== 'boolean') deny(422)
    const account = await agent(ctx, id)
    if (!permits(actor, is_active ? 'activate' : 'deactivate', { account })) deny(403)
    const request = req.headers.get('idempotency-key')
    const expected = req.headers.get('if-match')
    if (!request || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(request)
        || !expected || !/^\d+$/.test(expected) || !Number.isSafeInteger(Number(expected))) deny(422)
    if (is_active && !account.is_active) {
      if (!(await staffProfile(db, account.user_id))) deny(409, 'Profil agent à vérifier.')
      const links = await db
        .from('event_staff_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('staff_id', id)
      if (links.error || links.count == null) deny(503)
      if (links.count > 0)
        deny(409, 'Réactivation bloquée. Vérifie et retire les affectations existantes avant de réessayer.')
    }
    const result = await db.rpc('set_staff_active', {
      p_staff: id, p_active: is_active, p_version: Number(expected), p_request: request,
    })
    if (result.error?.code === '40001') deny(409, 'Droits modifiés. Actualise avant de réessayer.')
    if (result.error?.code === '42501') deny(403)
    if (result.error || result.data?.id !== id || result.data.is_active !== is_active)
      deny(503, 'Changement non confirmé. Actualise la liste avant de réessayer.')
    return reply(result.data)
  })
}
