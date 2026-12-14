import type { NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { deny, guarded, input, pages, publicStaff, reply } from '@/lib/team-server'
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
    const body = await input(req, ['name', 'email', 'password'])
    if (
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.trim().length > 200 ||
      typeof body.email !== 'string' ||
      body.email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
      typeof body.password !== 'string' ||
      body.password.length < 8 ||
      body.password.length > 128
    )
      deny(422)
    const name = body.name.trim(),
      email = body.email.trim()
    // Historical provisioning only. Never resolve or delete an existing identity by email.
    const admin = createAdminClient()
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: body.password,
      email_confirm: true,
      user_metadata: { name, role: 'staff' },
    })
    if (error) {
      if (['email_exists', 'user_already_exists'].includes(error.code ?? ''))
        deny(409, 'Création impossible avec ces informations.')
      if (error.status === 422) deny(422)
      deny(503)
    }
    const uid = data?.user?.id
    if (!uid || uid === actor.uid) deny(503)
    try {
      const profile = await admin
        .from('profiles')
        .upsert({ id: uid, name, role: 'staff' })
        .select('id,role,is_active')
        .single()
      if (
        profile.error ||
        profile.data?.id !== uid ||
        profile.data.role !== 'staff' ||
        profile.data.is_active !== true
      )
        deny(503)
      const result = await admin
        .from('staff_accounts')
        .insert({ organizer_id: actor.org.id, user_id: uid, name })
        .select('id,name,is_active,created_at,user_id,organizer_id')
        .single()
      const row = result.data
      if (result.error || !row?.id || row.user_id !== uid || row.organizer_id !== actor.org.id) deny(503)
      return reply({ id: row.id, name: row.name, is_active: row.is_active, created_at: row.created_at }, 201)
    } catch {
      // A lost response may hide a committed link. An uncertain lookup must preserve Auth.
      const linked = await admin.from('staff_accounts').select('id').eq('user_id', uid).maybeSingle()
      if (!linked.error && linked.data === null) {
        const removed = await admin.auth.admin.deleteUser(uid)
        if (removed.error) deny(503, 'Création à vérifier avant toute nouvelle tentative.')
      }
      deny(503, 'Création à vérifier avant toute nouvelle tentative.')
    }
  })
}
