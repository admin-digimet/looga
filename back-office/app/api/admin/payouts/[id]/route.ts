import { NextResponse } from 'next/server'
import { requireAdmin, AdminAuthError } from '@/lib/api/admin-guard'

const reply = (status: number) => NextResponse.json(
  { error: status === 409 ? 'Reversements suspendus. Historique en lecture seule.' : 'Demande refusée.' },
  { status, headers: { 'Cache-Control': 'private, no-store' } },
)

export async function PATCH() {
  try {
    await requireAdmin()
    return reply(409)
  } catch (error) {
    return reply(error instanceof AdminAuthError ? error.status : 503)
  }
}
