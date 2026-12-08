import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = { params: Promise<{ id: string }> }

// GET /api/events/[id]/assignments — liste les scanners assignés à cet événement
export async function GET(_req: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  const { data: ownedEvent, error: eventError } = await supabase
    .from('events').select('id, status').eq('id', id).eq('organizer_id', organizer.id).maybeSingle()
  if (eventError || !ownedEvent) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })


  const { data, error } = await supabase
    .from('event_staff_assignments')
    .select('*, staff_accounts!inner(id, name, is_active)')
    .eq('event_id', id)
    .eq('staff_accounts.organizer_id', organizer.id)
    .order('assigned_at', { ascending: true })

  if (error) {
    console.error('[assignments:get] failed')
    return NextResponse.json({ error: 'Impossible de charger les affectations.' }, { status: 500 })
  }
  return NextResponse.json(data ?? [])
}

// POST /api/events/[id]/assignments — assigner un scanner
export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  const { data: ownedEvent, error: eventError } = await supabase
    .from('events').select('id, status').eq('id', id).eq('organizer_id', organizer.id).maybeSingle()
  if (eventError || !ownedEvent) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })


  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !('staff_id' in body) ||
      typeof body.staff_id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.staff_id)) {
    return NextResponse.json({ error: 'staff_id invalide' }, { status: 422 })
  }
  const { staff_id } = body
  const { data: staff, error: staffError } = await supabase
    .from('staff_accounts').select('id, is_active').eq('id', staff_id)
    .eq('organizer_id', organizer.id).maybeSingle()
  if (staffError || !staff) return NextResponse.json({ error: 'Scanner introuvable' }, { status: 404 })
  if (['past', 'cancelled'].includes(ownedEvent.status)) {
    return NextResponse.json({ error: 'Événement non modifiable' }, { status: 409 })
  }
  if (!staff.is_active) return NextResponse.json({ error: 'Scanner inactif' }, { status: 409 })


  const { data: existing, error: existingError } = await supabase
    .from('event_staff_assignments').select('id').eq('event_id', id)
    .eq('staff_id', staff_id).maybeSingle()
  if (existingError) return NextResponse.json({ error: 'Affectations indisponibles' }, { status: 503 })
  if (existing) return NextResponse.json({ error: 'Affectation existante' }, { status: 409 })

  const { data, error } = await supabase
    .from('event_staff_assignments')
    .insert({ event_id: id, staff_id })
    .select('*, staff_accounts(id, name, is_active)')
    .single()

  if (error) {
    if (error.code === '23505') return NextResponse.json({ error: 'Affectation existante' }, { status: 409 })
    console.error('[assignments:create] failed')
    return NextResponse.json({ error: "Impossible d'affecter ce scanner." }, { status: 500 })
  }
  return NextResponse.json(data, { status: 201 })
}

// DELETE /api/events/[id]/assignments — retirer un scanner
export async function DELETE(request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) return NextResponse.json({ error: 'Accès refusé' }, { status: 403 })
  const { data: ownedEvent, error: eventError } = await supabase
    .from('events').select('id, status').eq('id', id).eq('organizer_id', organizer.id).maybeSingle()
  if (eventError || !ownedEvent) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })


  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 1 || !('staff_id' in body) ||
      typeof body.staff_id !== 'string' ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.staff_id)) {
    return NextResponse.json({ error: 'staff_id invalide' }, { status: 422 })
  }
  const { staff_id } = body
  const { data: staff, error: staffError } = await supabase
    .from('staff_accounts').select('id, is_active').eq('id', staff_id)
    .eq('organizer_id', organizer.id).maybeSingle()
  if (staffError || !staff) return NextResponse.json({ error: 'Scanner introuvable' }, { status: 404 })
  if (['past', 'cancelled'].includes(ownedEvent.status)) {
    return NextResponse.json({ error: 'Événement non modifiable' }, { status: 409 })
  }


  const { data, error } = await supabase
    .from('event_staff_assignments')
    .delete()
    .eq('event_id', id)
    .eq('staff_id', staff_id)
    .select('id')

  if (error) {
    console.error('[assignments:delete] failed')
    return NextResponse.json({ error: 'Impossible de retirer ce scanner.' }, { status: 500 })
  }
  if (!data?.length) return NextResponse.json({ error: 'Affectation introuvable' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
