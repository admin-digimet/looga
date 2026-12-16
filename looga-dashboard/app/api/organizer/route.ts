import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { validateOrganizationPatch } from '../../../lib/dashboard/organization'

export async function PATCH(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (!user || authError) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role,is_active')
    .eq('id', user.id)
    .single()
  if (profileError || profile?.role !== 'organizer' || profile.is_active !== true)
    return NextResponse.json({ error: 'Accès interdit' }, { status: 403 })
  const { data: organizer, error: orgError } = await supabase
    .from('organizers')
    .select('id,is_suspended')
    .eq('user_id', user.id)
    .single()
  if (orgError || !organizer || organizer.is_suspended !== false)
    return NextResponse.json({ error: 'Organisation introuvable.' }, { status: 404 })
  const body: unknown = await request.json().catch(() => null)
  const updates = validateOrganizationPatch(
    body,
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    organizer.id,
  )
  if (!updates) return NextResponse.json({ error: 'Informations invalides.' }, { status: 422 })
  // Preserve the existing server-only administrative write, scoped to the authenticated owner.
  const admin = createAdminClient()
  if (request.headers.get('origin') !== request.nextUrl.origin)
    return NextResponse.json({ error: 'Accès interdit' }, { status: 403 })
  const probe = await admin.rpc('org07_manage', {
    p_actor: user.id,
    p_action: 'read',
    p_input: { id: organizer.id },
  })
  if (probe.error?.code !== 'PGRST202')
    return NextResponse.json({ error: 'Actualise les paramètres.' }, { status: 409 })
  const { data: updated, error } = await admin
    .from('organizers')
    .update(updates)
    .eq('user_id', user.id)
    .eq('id', organizer.id)
    .select('id')
  if (error) return NextResponse.json({ error: 'Enregistrement impossible.' }, { status: 500 })
  if (!updated || updated.length !== 1)
    return NextResponse.json({ error: 'Organisation introuvable.' }, { status: 404 })
  // Personal profile fields are deliberately never written here.
  return NextResponse.json({ ok: true })
}
