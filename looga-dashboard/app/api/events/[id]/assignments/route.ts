import type { NextRequest } from 'next/server'
import { agent, deny, guarded, input, pages, reply, staffProfile, uuid, type Params } from '@/lib/team-server'
import { authorizedOrganization, permits } from '@/lib/team/live-access'
import { getEventLifecycle } from '../../../../../../packages/event-time'

function handle(request: NextRequest, { params }: Params, op: 'history' | 'assign' | 'remove') {
  return guarded(request, async (ctx) => {
    const { id } = await params,
      { db, actor } = ctx
    if (!uuid(id)) deny(422)
    const { data: event, error } = await db
      .from('events')
      .select('id,organizer_id,status,start_at,end_at,event_date,event_time,timezone')
      .eq('id', id)
      .eq('organizer_id', actor.org.id)
      .maybeSingle()
    if (error) deny(503)
    if (!event) deny(404)
    if (op === 'history')
      return reply(
        await pages((from, to) =>
          db
            .from('event_staff_assignments')
            .select('id,event_id,staff_id,assigned_at,staff_accounts!inner(id,name,is_active)', {
              count: 'exact',
            })
            .eq('event_id', id)
            .eq('staff_accounts.organizer_id', actor.org.id)
            .order('assigned_at')
            .order('id')
            .range(from, to),
        ),
      )
    const { staff_id } = await input(request, ['staff_id'])
    if (!uuid(staff_id)) deny(422)
    const account = await agent(ctx, staff_id)
    const state =
      event.status === 'published' ? getEventLifecycle(event, new Date().toISOString()) : event.status
    if (!authorizedOrganization(actor.org)) deny(403)
    if (!permits(actor, op, { account, event: { ...event, state } }))
      deny(409, 'Événement ou agent non éligible.')
    if (op === 'remove') {
      const result = await db
        .from('event_staff_assignments')
        .delete()
        .eq('event_id', id)
        .eq('staff_id', staff_id)
        .select('id')
      if (result.error) deny(503)
      if (!result.data?.length) deny(404)
      return reply({ ok: true })
    }
    if (!(await staffProfile(db, account.user_id))) deny(409, 'Profil agent à vérifier.')
    const existing = await db
      .from('event_staff_assignments')
      .select('id')
      .eq('event_id', id)
      .eq('staff_id', staff_id)
      .maybeSingle()
    if (existing.error) deny(503)
    if (existing.data) deny(409)
    const result = await db
      .from('event_staff_assignments')
      .insert({ event_id: id, staff_id })
      .select('id,event_id,staff_id,assigned_at,staff_accounts(id,name,is_active)')
      .single()
    if (result.error?.code === '23505') deny(409)
    if (result.error || !result.data) deny(503)
    return reply(result.data, 201)
  })
}
export function GET(req: NextRequest, ctx: Params) {
  return handle(req, ctx, 'history')
}
export function POST(req: NextRequest, ctx: Params) {
  return handle(req, ctx, 'assign')
}
export function DELETE(req: NextRequest, ctx: Params) {
  return handle(req, ctx, 'remove')
}
