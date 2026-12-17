const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? ''
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? ''

function baseHeaders() {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${ANON_KEY}`,
  }
}

export interface ApiUser {
  id: string
  name: string
  email?: string
  phone?: string
  role: string
  avatar_url: string | null
  push_token: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ApiOrganizer {
  id: string
  user_id: string
  name: string
  description: string | null
  logo_url: string | null
  website: string | null
  is_approved: boolean
  is_suspended: boolean
  created_at: string
}

export interface AuthResult {
  token: string
  refresh_token: string
  user: ApiUser
  organizer: ApiOrganizer | null
}

export interface RegisterOrganizerPayload {
  name: string
  email: string
  password: string
  phone?: string
  organization_name: string
  description?: string
}

export async function apiLogin(
  email: string,
  password: string,
): Promise<AuthResult> {
  // Isolated password grant. Only hand the session to the browser after both RLS checks.
  const { createClient } = await import('@supabase/supabase-js')
  const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, ANON_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
  const login = await db.auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (login.error || !login.data.session || !login.data.user)
    throw Object.assign(new Error('Session indisponible'), {
      status: login.error?.status ?? 503,
    })
  const id = login.data.user.id
  const [profile, owner] = await Promise.all([
    db.from('profiles').select('id,name,role,is_active').eq('id', id).single(),
    db
      .from('organizers')
      .select('id,user_id,name,is_suspended')
      .eq('user_id', id)
      .single(),
  ])
  const data = {
    user: profile.data,
    organizer: owner.data,
    token: login.data.session.access_token,
    refresh_token: login.data.session.refresh_token,
  }
  if (
    data?.user?.role !== 'organizer' ||
    !data.organizer ||
    data.user.is_active !== true ||
    data.organizer.is_suspended !== false ||
    data.user.id !== id ||
    data.organizer.user_id !== id
  ) {
    await db.auth.signOut({ scope: 'local' })
    throw Object.assign(new Error('Accès refusé'), { status: 403 })
  }
  if (!data.user.id || !data.token || !data.refresh_token)
    throw new Error('Session indisponible')
  return data as AuthResult
}

export async function apiRegisterOrganizer(
  payload: RegisterOrganizerPayload,
): Promise<AuthResult> {
  const res = await fetch(`${BASE_URL}/auth/register-organizer`, {
    method: 'POST',
    headers: baseHeaders(),
    body: JSON.stringify(payload),
  })
  const data = await res.json()
  if (!res.ok) {
    throw Object.assign(
      new Error(data.error ?? "Erreur lors de l'inscription"),
      { status: res.status },
    )
  }
  return data as AuthResult
}
