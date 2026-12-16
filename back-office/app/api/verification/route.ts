import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin, requireSuperAdmin, AdminAuthError } from '@/lib/api/admin-guard'
const reply = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private,no-store' } })
export async function POST(req: NextRequest) {
  try {
    if (
      req.headers.get('origin') !== req.nextUrl.origin ||
      req.headers.get('x-org07') !== '1' ||
      Number(req.headers.get('content-length')) > 12000
    )
      return reply(null, 403)
    const ctx = await requireAdmin()
    requireSuperAdmin(ctx)
    const { action, ref, index, revision, state, reason, note, confirm, q, kind, sort, page } =
      await req.json()
    if (!['queue', 'detail', 'file', 'decide'].includes(action)) return reply(null, 400)
    if (
      action === 'decide' &&
      (confirm !== true ||
        typeof reason !== 'string' ||
        typeof note !== 'string' ||
        (!reason.trim() && state !== 'verified'))
    )
      return reply(null, 422)
    const { data, error } = await ctx.admin.rpc('org07_manage', {
      p_actor: ctx.userId,
      p_action: action,
      p_input: { ref, index, revision, state, reason: reason?.trim(), note, q, kind, sort, page },
    })
    if (error || !data) return reply(null, 409)
    if (action === 'file') {
      const { data: signed } = await ctx.admin.storage
        .from('org07-proof')
        .createSignedUrl(data, 45, { download: true })
      return signed ? reply({ url: signed.signedUrl }) : reply(null, 503)
    }
    return reply(data)
  } catch (e) {
    return reply(null, e instanceof AdminAuthError ? e.status : 503)
  }
}
