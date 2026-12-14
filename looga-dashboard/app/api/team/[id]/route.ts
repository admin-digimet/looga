import type { NextRequest } from 'next/server'
import {
  agent,
  deny,
  detail,
  guarded,
  input,
  publicStaff,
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
    if (account.is_active === is_active) deny(409, 'Statut déjà enregistré.')
    if (is_active) {
      if (!(await staffProfile(db, account.user_id))) deny(409, 'Profil agent à vérifier.')
      const links = await db
        .from('event_staff_assignments')
        .select('id', { count: 'exact', head: true })
        .eq('staff_id', id)
      if (links.error || links.count == null) deny(503)
      if (links.count > 0)
        deny(409, 'Réactivation bloquée. Vérifie et retire les affectations existantes avant de réessayer.')
    }
    const result = await db
      .from('staff_accounts')
      .update({ is_active })
      .eq('id', id)
      .eq('organizer_id', actor.org.id)
      .eq('user_id', account.user_id)
      .eq('is_active', !is_active)
      .select(publicStaff)
      .maybeSingle()
    if (result.error || !result.data || result.data.is_active !== is_active)
      deny(503, 'Changement non confirmé. Actualise la liste avant de réessayer.')
    return reply(result.data)
  })
}
