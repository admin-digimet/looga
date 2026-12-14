import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { authorizedOrganization, permits, type Actor } from '@/lib/team/live-access'

type DB = Awaited<ReturnType<typeof createClient>>
type Owner = { db: DB; actor: Actor }
export type Params = { params: Promise<{ id: string }> }
export const uuid = (id: unknown): id is string =>
  typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
export function reply(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
  })
}
const messages = {
  401: 'Connexion requise.',
  403: 'Accès refusé.',
  404: 'Ressource introuvable.',
  409: 'Opération en conflit.',
  422: 'Paramètres invalides.',
  503: 'Service momentanément indisponible.',
}
export class AccessError extends Error {
  constructor(
    public status: keyof typeof messages,
    message = messages[status],
  ) {
    super(message)
  }
}
export function deny(code: keyof typeof messages, message?: string): never {
  throw new AccessError(code, message)
}
export async function owner(): Promise<Owner> {
  const db = await createClient()
  const {
    data: { user },
    error,
  } = await db.auth.getUser()
  if (
    error &&
    error.status !== 400 &&
    error.status !== 401 &&
    error.status !== 403 &&
    error.name !== 'AuthSessionMissingError'
  )
    deny(503)
  if (error || !user) deny(401)
  const profile = await db.from('profiles').select('id,role,is_active').eq('id', user.id).maybeSingle()
  if (profile.error) deny(503)
  if (!profile.data || profile.data.role !== 'organizer' || profile.data.is_active !== true) deny(403)
  const org = await db
    .from('organizers')
    .select('id,user_id,is_approved,is_suspended')
    .eq('user_id', user.id)
    .maybeSingle()
  if (org.error) deny(503)
  if (!org.data) deny(403)
  const actor = { uid: user.id, profile: profile.data, org: org.data }
  if (!permits(actor, 'history')) deny(403)
  return { db, actor }
}
export async function guarded(req: NextRequest, action: (ctx: Owner) => Promise<Response>) {
  try {
    const ctx = await owner()
    if (req?.nextUrl?.searchParams.size) deny(422)
    return await action(ctx)
  } catch (e) {
    return e instanceof AccessError
      ? reply({ error: e.message }, e.status)
      : reply({ error: messages[503] }, 503)
  }
}
export async function input(request: NextRequest, keys: string[]) {
  const data: unknown = await request.json().catch(() => null)
  if (
    !data ||
    typeof data !== 'object' ||
    Array.isArray(data) ||
    Object.keys(data).length !== keys.length ||
    !keys.every((k) => Object.prototype.hasOwnProperty.call(data, k))
  )
    deny(422)
  return data as Record<string, unknown>
}
export async function pages<T extends { id: string }>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown; count: number | null }>,
) {
  const all: T[] = [],
    seen = new Set<string>()
  let expected: number | undefined
  for (;;) {
    const { data, error, count } = await read(all.length, all.length + 999)
    if (error || !data || count === null || !Number.isSafeInteger(count)) deny(503)
    expected ??= count
    if (expected !== count || (!data.length && all.length < count) || all.length + data.length > count)
      deny(503)
    for (const row of data) {
      if (!row.id || seen.has(row.id)) deny(503)
      seen.add(row.id)
      all.push(row)
    }
    if (all.length === count) return all
  }
}
export const publicStaff = 'id,name,is_active,created_at,authorization_version'
export async function agent({ db, actor }: Owner, id: string) {
  if (!uuid(id)) deny(422)
  const { data, error } = await db
    .from('staff_accounts')
    .select('id,name,is_active,created_at,user_id,organizer_id,authorization_version')
    .eq('id', id)
    .eq('organizer_id', actor.org.id)
    .maybeSingle()
  if (error) deny(503)
  if (!data || data.organizer_id !== actor.org.id) deny(404)
  return data
}
export async function staffProfile(db: DB, uid: string) {
  const { data, error } = await db.from('profiles').select('id,role,is_active').eq('id', uid).maybeSingle()
  if (error) deny(503)
  return data?.id === uid && data.role === 'staff' && data.is_active === true
}
export async function detail(ctx: Owner, id: string) {
  const { db, actor } = ctx,
    staff = await agent(ctx, id)
  const org = actor.org.id
  const assignments = await pages((from, to) =>
    db
      .from('event_staff_assignments')
      .select(
        'id,event_id,assigned_at,events!inner(id,title,event_date,status,start_at,end_at,event_time,timezone)',
        { count: 'exact' },
      )
      .eq('staff_id', id)
      .eq('events.organizer_id', org)
      .order('assigned_at', { ascending: false })
      .order('id')
      .range(from, to),
  )
  const eligible = !!staff.user_id && (await staffProfile(db, staff.user_id))
  const scans =
    staff.user_id && authorizedOrganization(actor.org)
      ? await pages((from, to) =>
          db
            .from('ticket_scans')
            .select('id,status,scanned_at,events!inner(id)', { count: 'exact' })
            .eq('staff_id', staff.user_id)
            .eq('events.organizer_id', org)
            .order('scanned_at', { ascending: false })
            .order('id')
            .range(from, to),
        )
      : null
  const count = (status: string) => scans?.filter((s) => s.status === status).length ?? null
  return {
    id: staff.id,
    name: staff.name,
    is_active: staff.is_active,
    created_at: staff.created_at,
    eligible: eligible && staff.is_active === true && authorizedOrganization(actor.org),
    assignments,
    events_assigned: assignments.length,
    total_scans: scans?.length ?? null,
    valid_scans: count('valid'),
    invalid_scans: count('invalid'),
    already_used: count('already_used'),
    last_scan_at: scans?.[0]?.scanned_at ?? null,
  }
}
