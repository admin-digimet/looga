import type { NextRequest } from 'next/server'
import {
  agent,
  deny,
  guarded,
  input,
  pages,
  reply,
  staffProfile,
  uuid,
  type Params,
} from '@/lib/team-server'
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
            .select(
              'id,event_id,staff_id,assigned_at,revision,valid_from,valid_until,staff_accounts!inner(id,name,is_active)',
              {
                count: 'exact',
              },
            )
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
    if (op === 'assign' && !(await staffProfile(db, account.user_id))) deny(409)
    const { data: existing, error: readError } = await db
      .from('event_staff_assignments')
      .select('revision')
      .eq('event_id', id)
      .eq('staff_id', staff_id)
      .maybeSingle()
    if (readError) deny(503)
    if (op === 'assign' && existing) deny(409)
    if (op === 'remove' && !existing) deny(404)
    if (op === 'remove' && request.headers.get('if-match') !== existing?.revision)
      deny(409, 'Actualise les affectations.')
    if (
      request.headers.get('origin') !== request.nextUrl.origin ||
      request.headers.get('content-type')?.split(';')[0] !== 'application/json'
    )
      deny(403)
    const result = await db.rpc('org06_change', {
      operation: op === 'assign' ? 'create' : 'remove',
      items: [{ event: id, agent: staff_id, revision: existing?.revision }],
    })
    if (result.error) deny(503)
    if (!result.data?.ok) deny(409)
    return reply(result.data, op === 'assign' ? 201 : 200)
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
