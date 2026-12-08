import { NextResponse, type NextRequest } from 'next/server'
import { createClient, createAdminClient } from '@/lib/supabase/server'

// GET /api/team — liste des scanners de l'organisateur
export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) return NextResponse.json({ error: 'Organisateur introuvable' }, { status: 404 })

  const { data, error } = await supabase
    .from('staff_accounts')
    .select('*, profiles(name, avatar_url)')
    .eq('organizer_id', organizer.id)
    .order('created_at', { ascending: false })

  if (error) return NextResponse.json({ error: 'Impossible de charger les agents' }, { status: 503 })
  return NextResponse.json(data ?? [])
}

// POST /api/team — créer un compte scanner
export async function POST(request: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) return NextResponse.json({ error: 'Organisateur introuvable' }, { status: 404 })

  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).length !== 3 ||
      !('name' in body) || typeof body.name !== 'string' ||
      !('email' in body) || typeof body.email !== 'string' ||
      !('password' in body) || typeof body.password !== 'string' ||
      body.name.trim().length < 1 || body.name.trim().length > 200 ||
      body.email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
      body.password.length < 8 || body.password.length > 128) {
    return NextResponse.json({ error: 'Identité, email ou mot de passe invalide' }, { status: 422 })
  }
  const name = body.name.trim()
  const email = body.email.trim()
  const password = body.password

  let admin: ReturnType<typeof createAdminClient>
  try {
    admin = createAdminClient()
  } catch {
    return NextResponse.json({ error: 'Service indisponible' }, { status: 503 })
  }

  // Créer le compte auth Supabase (email déjà confirmé)
  const { data: newUser, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, role: 'staff' },
  })

  if (createError || !newUser.user) return NextResponse.json({ error: 'Impossible de créer le compte scanner' }, { status: 500 })
  // Compensation limitée au compte Auth créé par cette requête.
  const userId = newUser.user.id
  async function compensate() {
    try {
      // En cas de réponse réseau ambiguë, ne pas supprimer un compte déjà associé.
      const { data: linked, error: lookupError } = await admin.from('staff_accounts')
        .select('id').eq('user_id', userId).maybeSingle()
      if (lookupError || linked) {
        console.error('[team:create] compensation requires reconciliation')
        return false
      }
      const { error } = await admin.auth.admin.deleteUser(userId)
      if (error) {
        console.error('[team:create] compensation failed')
        return false
      }
      return true
    } catch {
      console.error('[team:create] compensation failed')
      return false
    }
  }

  // Insérer le profil staff. Si ça échoue, on annule le compte auth créé
  // pour ne pas laisser un scanner orphelin (compte sans profil → login cassé).
  const { error: profileError } = await admin.from('profiles').upsert({
    id: newUser.user.id,
    name,
    role: 'staff',
  })
  if (profileError) {
    console.error('[team:create] profile upsert failed')
    await compensate()
    return NextResponse.json(
      { error: "Impossible de créer le compte scanner. Réessaie dans un instant." },
      { status: 500 },
    )
  }

  // Insérer dans staff_accounts
  const { data: staffAccount, error: staffError } = await admin
    .from('staff_accounts')
    .insert({
      organizer_id: organizer.id,
      user_id: newUser.user.id,
      name,
    })
    .select()
    .single()

  if (staffError || !staffAccount) {
    console.error('[team:create] staff_accounts insert failed')
    await compensate()
    return NextResponse.json(
      { error: "Impossible d'enregistrer le scanner. Réessaie dans un instant." },
      { status: 500 },
    )
  }
  return NextResponse.json(staffAccount, { status: 201 })
}
