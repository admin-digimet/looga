import type { NextRequest } from 'next/server'
import { deny, guarded, pages, publicStaff, reply } from '@/lib/team-server'
import { permits } from '@/lib/team/live-access'

export function GET(req: NextRequest) {
  return guarded(req, async ({ db, actor }) =>
    reply(
      await pages((from, to) =>
        db
          .from('staff_accounts')
          .select(publicStaff, { count: 'exact' })
          .eq('organizer_id', actor.org.id)
          .order('created_at', { ascending: false })
          .order('id')
          .range(from, to),
      ),
    ),
  )
}

export function POST(req: NextRequest) {
  return guarded(req, async ({ actor }) => {
    if (!permits(actor, 'create')) deny(403)
    return reply({ error: 'La création directe est fermée. Invite cet agent depuis Mon équipe.' }, 410)
  })
}
