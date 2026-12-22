import { writeLocation } from '@/lib/api/location'
import { coordinateWrite } from '../../../../packages/event-ui/coordinates'
import { normalizeCity, splitExistingLocation } from '@/lib/events/cities'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { validateEventCreate } from '@/lib/api/validateEvent'
import { normalizeEventWrite } from '@/lib/api/eventTemporalWrite'
import type { CreateEventPayload } from '@/types'
import { emptyStudio, STUDIO_BUCKET } from '../../../../packages/event-studio'
import { validateCapacity, validateTicketConfig } from '../../../../packages/event-ticketing'

// GET /api/events — liste des événements de l'organisateur
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = createAdminClient()

  // Admin client pour bypasser RLS sur la lookup organizer
  let { data: organizer } = await admin
    .from('organizers')
    .select('id')
    .eq('user_id', user.id)
    .single()

  // Auto-créer l'entrée organizer si elle n'existe pas (cas migration manuelle)
  if (!organizer) {
    const { data: newOrg } = await admin
      .from('organizers')
      .insert({ user_id: user.id, name: user.email ?? 'Mon organisation' })
      .select('id')
      .single()
    organizer = newOrg
  }

  if (!organizer) return NextResponse.json({ error: 'Organisateur introuvable' }, { status: 404 })

  const { data: events, error } = await supabase
    .from('events')
    .select(`
      *,
      ticket_types (*)
    `)
    .eq('organizer_id', organizer.id)
    .order('event_date', { ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(events)
}

// POST /api/events — créer un événement avec ses types de billets
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const raw = await request.json().catch(() => null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return NextResponse.json({ error: 'Événement invalide.' }, { status: 422 })
  const creationId = raw.creation_id
  if (creationId !== undefined && (typeof creationId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(creationId) || raw.status !== 'draft'))
    return NextResponse.json({error:'Identifiant de brouillon invalide.'},{status:422})
  // Check the additive schema before creating anything. A preview connected to
  // an unsynchronised database must never leave a partial event behind.
  if (creationId) {
    const {error: schemaError} = await supabase.from('events').select('studio_content').limit(0)
    if (schemaError) return NextResponse.json({error:'Studio ORG09 indisponible sur cette base.'},{status:503})
  }
  const temporal = normalizeEventWrite(raw)
  if (!temporal.ok) return NextResponse.json({ error: temporal.error }, { status: 422 })
  const body: CreateEventPayload = { ...raw, ...temporal.fields }

  const city = normalizeCity(body.city !== undefined ? body.city : splitExistingLocation(typeof body.location_address === 'string' ? body.location_address : '').city)
  if (!city || (raw.is_location_secret !== undefined && typeof raw.is_location_secret !== 'boolean')) return NextResponse.json({ error: 'Ville non autorisée.' }, { status: 422 })
  const coordinates = coordinateWrite(body.latitude === undefined ? null : body.latitude, body.longitude === undefined ? null : body.longitude)
  if (!coordinates.ok) return NextResponse.json({ error: 'Coordonnées GPS invalides.' }, { status: 422 })
  const validationError = validateEventCreate(body)
  if (validationError) return NextResponse.json({ error: validationError }, { status: 422 })
  if (body.org10_capacity !== undefined) {
    const issue = validateCapacity(body.org10_capacity) ||
      body.ticket_types.map(t => t.config ? validateTicketConfig(t.config,t.price) : 'Configuration de billet manquante.').find(Boolean)
    if (issue) return NextResponse.json({error:issue},{status:422})
    const {error: schemaError} = await supabase.from('events').select('org10_capacity').limit(0)
    if (schemaError) return NextResponse.json({error:'Billetterie ORG10 indisponible sur cette base.'},{status:503})
    const {data:profile,error:profileError}=await supabase.from('profiles').select('role,is_active').eq('id',user.id).single()
    if(profileError||!profile?.is_active||profile.role!=='organizer')
      return NextResponse.json({error:'Accès organisateur requis.'},{status:403})
  }

  const admin = createAdminClient()

  let { data: organizer } = await admin
    .from('organizers')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (!organizer) {
    const { data: newOrg } = await admin
      .from('organizers')
      .insert({ user_id: user.id, name: user.email ?? 'Mon organisation' })
      .select('id')
      .single()
    organizer = newOrg
  }

  if (!organizer) return NextResponse.json({ error: 'Organisateur introuvable' }, { status: 404 })

  if (creationId) {
    const {data: existing,error: lookupError} = await admin.from('events')
      .select('id,organizer_id,status,studio_content').eq('id',creationId).maybeSingle()
    if (lookupError) return NextResponse.json({error:'Vérification du brouillon impossible.'},{status:500})
    if (existing) {
      if (existing.organizer_id !== organizer.id || existing.status !== 'draft')
        return NextResponse.json({error:'Brouillon indisponible.'},{status:409})
      return NextResponse.json({error:'Ce brouillon existe déjà. Ouvre-le pour reprendre la saisie.',eventId:existing.id},{status:409})
    }
  }

  const minPrice = body.ticket_types.length > 0
    ? Math.min(...body.ticket_types.map((t) => t.price))
    : 0

  const { data: event, error: eventError } = await admin
    .from('events')
    .insert({
      ...(creationId ? {id:creationId} : {}),
      organizer_id: organizer.id,
      title: body.title,
      description: body.description,
      category: body.category,
      ...temporal.fields,
      city, location_name: 'Lieu tenu secret',
      image_url: body.image_url,
      status: 'draft',
      min_price: minPrice,
      ...(body.org10_capacity !== undefined ? {org10_capacity:body.org10_capacity} : {}),
    })
    .select()
    .single()

  if (eventError) {
    console.error('[events:create] insert error:', eventError)
    return NextResponse.json(
      { error: "Impossible de créer l'événement. Vérifie les informations saisies et réessaie." },
      { status: 500 },
    )
  }

  const failure = await writeLocation(admin,user.id,event,city,{
    ...body,...coordinates.fields,is_location_secret:body.is_location_secret ?? false,
  })
  if (failure) {
    await admin.from('events').delete().eq('id',event.id).eq('status','draft').eq('updated_at',event.updated_at)
    return NextResponse.json({error:'Enregistrement du lieu impossible.'},{status:failure})
  }

  // Insérer les types de billets
  if (body.ticket_types.length > 0) {
    const ticketTypesData = body.ticket_types.map((t) => ({
      event_id: event.id,
      name: t.name,
      description: t.description,
      price: t.price,
      stock_total: t.stock_total,
      stock_remaining: t.stock_total,
      advantages: t.advantages,
      ...(t.config ? {org10_config:t.config} : {}),
    }))

    const { error: ttError } = await admin.from('ticket_types').insert(ticketTypesData)
    if (ttError) {
      console.error('[events:create] ticket_types insert error:', ttError)
      return NextResponse.json(
        { error: "Impossible d'enregistrer les types de billets. Vérifie les montants et les quantités, puis réessaie." },
        { status: 500 },
      )
    }
  }

  const {data: saved,error} = await admin.from('events')
    .update({status:body.status ?? 'published', ...(creationId ? {studio_content:emptyStudio()} : {})}).eq('id',event.id).eq('status','draft')
    .eq('is_location_secret',body.is_location_secret ?? false).select().single()
  if (error) return NextResponse.json({error:'Publication impossible. Vérifie le brouillon.'},{status:409})
  return NextResponse.json(saved, { status: 201 })
}
