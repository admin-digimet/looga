import { categoryGroup } from '../../../../../packages/event-ui/category-catalog'
import { writeLocation } from '@/lib/api/location'
import { coordinateWrite } from '../../../../../packages/event-ui/coordinates'
import { normalizeCity, splitExistingLocation } from '@/lib/events/cities'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { validateTicketTypes } from '@/lib/api/validateEvent'
import { normalizeEventWrite } from '@/lib/api/eventTemporalWrite'
import { userOwnsEvent } from '@/lib/api/ownership'
import { validateEventCreate } from '@/lib/api/validateEvent'
import { validateStudio, studioPaths, STUDIO_BUCKET, type StudioContent } from '../../../../../packages/event-studio'
import { eventHasEnded } from '../../../../../packages/event-time'
import { validateCapacity, validateTicketConfig } from '../../../../../packages/event-ticketing'

type Params = { params: Promise<{ id: string }> }

// GET /api/events/[id]
export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
  if (!(await userOwnsEvent(createAdminClient(),user.id,id)))
    return NextResponse.json({error:'Accès refusé.'},{status:403,headers:{'Cache-Control':'private, no-store'}})

  const { data: event, error } = await supabase
    .from('events')
    .select(`*, ticket_types (*)`)
    .eq('id', id)
    .single()

  if (error || !event) return NextResponse.json({ error: 'Événement introuvable' }, { status: 404 })
  return NextResponse.json(event,{headers:{'Cache-Control':'private, no-store'}})
}

// PATCH /api/events/[id]
export async function PATCH(request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = createAdminClient()

  // Anti-IDOR : l'event doit appartenir à l'organisateur du user.
  if (!(await userOwnsEvent(admin, user.id, id))) {
    return NextResponse.json({ error: 'Accès refusé à cet événement' }, { status: 403 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ error: 'Événement invalide.' }, { status: 422 })
  const { ticket_types, org10_capacity, expected_updated_at, is_location_secret, city: requestedCity, ...eventFields } = body
  const city = normalizeCity(requestedCity !== undefined ? requestedCity : (typeof eventFields.location_address === 'string' ? splitExistingLocation(eventFields.location_address).city : ''))
  if (requestedCity !== undefined && !city) return NextResponse.json({ error: 'Ville non autorisée.' }, { status: 422 })
  if ('category' in eventFields && !categoryGroup(eventFields.category)) return NextResponse.json({ error: 'Catégorie inconnue.' }, { status: 422 })
  const allowed = ['title','description','category','event_date','event_time','start_at','end_at','timezone','location_name','location_address','location_url','latitude','longitude','image_url','status','studio_content']
  if (Object.keys(eventFields).some(key => !allowed.includes(key))) return NextResponse.json({ error: 'Champ de modification non autorisé.' }, { status: 422 })
  const { data: current, error: currentError } = await admin.from('events')
    .select('*')
    .eq('id', id).single()
  if (currentError || !current) return NextResponse.json({ error: 'Impossible de charger les dates de l’événement.' }, { status: 409 })
  if ('latitude' in eventFields || 'longitude' in eventFields) {
    const coordinates = coordinateWrite(eventFields.latitude, eventFields.longitude)
    if (!coordinates.ok) return NextResponse.json({ error: 'Coordonnées GPS invalides.' }, { status: 422 })
    Object.assign(eventFields, coordinates.fields)
  }
  const temporal = normalizeEventWrite(eventFields, current)
  if (!temporal.ok) return NextResponse.json({ error: temporal.error }, { status: 422 })

  if (['cancelled','past','completed'].includes(current.status) || (current.status!=='draft' && eventHasEnded(current)))
    return NextResponse.json({error:'Cet événement est en lecture seule.'},{status:409})
  const nextStatus = eventFields.status ?? current.status
  if (!(current.status === 'draft' ? ['draft','published','cancelled'] : ['published','cancelled']).includes(String(nextStatus)))
    return NextResponse.json({error:'Transition de statut interdite.'},{status:422})
  const content = eventFields.studio_content ?? current.studio_content
  if ('studio_content' in eventFields && (expected_updated_at !== current.updated_at || !content))
    return NextResponse.json({error:'Version du brouillon modifiée.'},{status:409})
  if (content) {
    const issue = validateStudio(content,id,{start:temporal.fields.start_at,end:temporal.fields.end_at,zone:temporal.fields.timezone},nextStatus==='published')
    if (issue) return NextResponse.json({error:issue},{status:422})
    const paths = studioPaths(content as StudioContent)
    if (paths.length) {
      const {data:urls,error:mediaError} = await supabase.storage.from(STUDIO_BUCKET).createSignedUrls(paths,60)
      if (mediaError || !urls || urls.some(u=>u.error || !u.signedUrl))
        return NextResponse.json({error:'Un média est absent ou inaccessible.'},{status:422})
    }
  }
  if (nextStatus === 'published') {
    const {data:storedTypes,error:typesError} = await admin.from('ticket_types').select('*').eq('event_id',id)
    if (typesError) return NextResponse.json({error:'Billetterie indisponible.'},{status:500})
    const merged = {...current,...eventFields,...temporal.fields,status:'published',ticket_types:ticket_types ?? storedTypes}
    const issue = validateEventCreate({...merged,image_url:content?.coverPath || merged.image_url})
    if (issue || !temporal.fields.end_at || (!content?.coverPath && !merged.image_url))
      return NextResponse.json({error:issue || 'Fin et affiche requises pour publier.'},{status:422})
    if (current.status==='draft' && Date.parse(temporal.fields.start_at)<Date.now())
      return NextResponse.json({error:'La publication d’un événement passé est interdite.'},{status:422})
  }

  const validationError = validateTicketTypes(ticket_types, false)
  if (validationError) return NextResponse.json({ error: validationError }, { status: 422 })
  if (org10_capacity !== undefined) {
    const issue = validateCapacity(org10_capacity) || validateTicketTypes(ticket_types, true) ||
      (Array.isArray(ticket_types) ? ticket_types.map(t => t.config ? validateTicketConfig(t.config,t.price) : 'Configuration manquante.').find(Boolean) : 'Billetterie invalide.')
    if (issue) return NextResponse.json({error:issue},{status:422})
    if (expected_updated_at === undefined) return NextResponse.json({error:'Version requise.'},{status:409})
    const {data:profile,error:profileError}=await supabase.from('profiles').select('role,is_active').eq('id',user.id).single()
    if(profileError||!profile?.is_active||profile.role!=='organizer')
      return NextResponse.json({error:'Accès organisateur requis.'},{status:403})
  }

  const keys = ['location_name','location_address','location_url','latitude','longitude']
  let version = current.updated_at
  if (expected_updated_at !== undefined && expected_updated_at !== version)
    return NextResponse.json({error:'Événement modifié. Recharge la page.'},{status:409})
  if (is_location_secret !== undefined || requestedCity !== undefined || keys.some(k=>k in eventFields)) {
    if (!city || typeof is_location_secret !== 'boolean' || expected_updated_at !== version ||
        !keys.every(k=>k in eventFields) || (is_location_secret && !current.is_location_secret && current.status !== 'draft'))
      return NextResponse.json({error:'Lieu incomplet ou modifié. Recharge la page.'},{status:409})
    const failure = await writeLocation(admin,user.id,{id,updated_at:version},city,{...eventFields,is_location_secret})
    if (failure) return NextResponse.json({error:'Modification du lieu impossible.'},{status:failure})
    for (const key of keys) delete eventFields[key]
    const {data: saved} = await admin.from('events').select('updated_at').eq('id',id)
      .eq('is_location_secret',is_location_secret).single()
    if (!saved) return NextResponse.json({error:'Lieu modifié. Recharge la page.'},{status:409})
    version = saved.updated_at
  }
  const { data, error } = await admin
    .from('events')
    .update({ ...eventFields, ...temporal.fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('updated_at', version)
    .select()
    .single()

  if (error) {
    console.error('[events:update] event update error:', error)
    return NextResponse.json(
      { error: "Impossible de mettre à jour l'événement. Vérifie les informations saisies et réessaie." },
      { status: 500 },
    )
  }

  if (org10_capacity !== undefined) {
    const {data: saved,error: ticketError} = await supabase.rpc('org10_save_ticketing',{
      p_event_id:id,p_version:data.updated_at,p_types:ticket_types,p_capacity:org10_capacity,
    })
    if (ticketError) return NextResponse.json({
      error:'Événement enregistré, billetterie non enregistrée. Recharge la page avant de réessayer.',
    },{status:409})
    return NextResponse.json({...data,updated_at:saved.updated_at})
  }

  if (Array.isArray(ticket_types)) {
    // Snapshot AVANT toute modification pour calculer les suppressions correctement
    const { data: snap } = await admin
      .from('ticket_types')
      .select('id')
      .eq('event_id', id)
    const currentIds = new Set((snap ?? []).map((r: { id: string }) => r.id))

    const withId = ticket_types.filter((t: Record<string, unknown>) => t.id)
    const withoutId = ticket_types.filter((t: Record<string, unknown>) => !t.id)
    const keptIds = new Set(withId.map((t: Record<string, unknown>) => t.id as string))

    // 1. UPDATE les types existants
    for (const t of withId) {
      const row = t as Record<string, unknown>
      const typeId = row.id as string
      const updateFields: Record<string, unknown> = {}
      for (const k of ['name', 'description', 'price', 'stock_total', 'advantages']) {
        if (k in row) updateFields[k] = row[k]
      }
      const { error: updErr } = await admin
        .from('ticket_types')
        .update(updateFields)
        .eq('id', typeId)
        .eq('event_id', id)
      if (updErr) {
        console.error('[events:update] ticket_types update error:', updErr)
        return NextResponse.json(
          { error: "Impossible de mettre à jour un type de billet. Vérifie les montants et les quantités, puis réessaie." },
          { status: 500 },
        )
      }
    }

    // 2. INSERT les nouveaux types
    if (withoutId.length > 0) {
      const rows = withoutId.map((t: Record<string, unknown>) => ({
        name: t.name,
        description: t.description ?? '',
        price: t.price,
        stock_total: t.stock_total,
        stock_remaining: t.stock_total, // nouveau type → tout le stock est dispo (colonne NOT NULL)
        advantages: t.advantages ?? '',
        event_id: id,
      }))
      const { error: insertErr } = await admin.from('ticket_types').insert(rows)
      if (insertErr) {
        console.error('[events:update] ticket_types insert error:', insertErr)
        return NextResponse.json(
          { error: "Impossible d'ajouter les nouveaux types de billets. Vérifie les montants et les quantités, puis réessaie." },
          { status: 500 },
        )
      }
    }

    // 3. Gérer les types retirés
    const deactivated: string[] = []
    for (const rid of [...currentIds].filter((rid) => !keptIds.has(rid))) {
      const { error: delErr } = await admin.from('ticket_types').delete().eq('id', rid)
      if (delErr) {
        // Preserve issued tickets and any pending reservation.
        const { data: tt } = await admin.from('ticket_types').select('name').eq('id', rid).single()
        const {error:disableError}=await admin.from('ticket_types').update({is_active:false}).eq('id',rid).eq('event_id',id)
        if(disableError)return NextResponse.json({error:'Catégorie conservée. Une réservation peut être en cours.'},{status:409})
        if (tt?.name) deactivated.push(tt.name)
      }
    }

    if (deactivated.length > 0) {
      const names = deactivated.join(', ')
      return NextResponse.json({
        ...data,
        warning: `Des billets existent pour : ${names}. Ces catégories ont été suspendues et les billets restent valides.`,
      })
    }
  }

  return NextResponse.json(data)
}

// DELETE /api/events/[id]
export async function DELETE(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const admin = createAdminClient()

  // Anti-IDOR : l'event doit appartenir à l'organisateur du user.
  if (!(await userOwnsEvent(admin, user.id, id))) {
    return NextResponse.json({ error: 'Accès refusé à cet événement' }, { status: 403 })
  }

  const { error } = await admin.from('events').update({ status: 'cancelled' }).eq('id', id)

  if (error) {
    console.error('[events:delete] error:', error)
    return NextResponse.json({ error: "Impossible d'annuler l'événement." }, { status: 500 })
  }
  return NextResponse.json({ success: true })
}
