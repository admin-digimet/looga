import {invitationOrigin} from '@/lib/invitations/invitation-server'
import type { NextRequest } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/server'
import { reply } from '@/lib/team-server'
import { hash, validRequest } from '@/lib/invitations/invitation-server'
import { strongPassword } from '@/lib/team/password'

export async function POST(req: NextRequest) {
  const invalid = () =>
    reply(
      {
        error:
          'Invitation invalide, expirée, annulée ou déjà utilisée. Demande un nouveau lien si nécessaire.',
      },
      409,
    )
  if (!validRequest(req) || req.nextUrl.search) return reply({ error: 'Accès refusé.' }, 403)
  const body = await req.json().catch(() => null)
  if (!body || typeof body.token !== 'string' || !/^[a-f0-9]{64}$/.test(body.token)) return invalid()
  const inspect = body.action === 'inspect',
    signup = body.action === 'signup'
  if (
    (!inspect && !signup && body.action !== 'accept') ||
    Object.keys(body).sort().join(',') !== (inspect ? 'action,token' : 'action,email,password,token')
  )
    return reply({ error: 'Paramètres invalides.' }, 422)
  try {
    const admin = createAdminClient(),
      p_hash = hash(body.token)
    const { data, error } = await admin.rpc('org05_delivery', { p_state: 'inspect', p_hash })
    if (error?.code === '42501') return invalid()
    if (error || !data?.email) return reply({ error: 'Vérification indisponible.' }, 503)
    if (inspect) return reply({ name: data.name, organization: data.organization, email: data.email })
    if (
      typeof body.email !== 'string' ||
      body.email.trim().toLowerCase() !== data.email ||
      typeof body.password !== 'string' ||
      !body.password ||
      body.password.length > 256
    )
      return invalid()
    // Separate from the organizer cookie. Session credentials never leave this handler.
    const db = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    )
    try {
      if (signup) {
        if (!strongPassword(body.password)) return reply({ error: 'Mot de passe non conforme.' }, 422)
        const created = await db.auth.signUp({
          email: data.email,
          password: body.password,
          options: { emailRedirectTo: invitationOrigin() + '/auth/agent/confirmed' },
        })
        if (created.error)
          return reply({ error: 'Inscription impossible. Si tu as déjà un compte, connecte-toi.' }, 409)
        return reply({ registered: true })
      }
      const login = await db.auth.signInWithPassword({ email: data.email, password: body.password })
      const user = login.data.user
      if (
        login.error ||
        !user?.email_confirmed_at || user.app_metadata?.auth01_email_unverified ||
        user.email?.toLowerCase() !== data.email ||
        !login.data.session
      )
        return reply(
          { error: 'Connexion refusée. Vérifie tes identifiants et la confirmation de ton adresse.' },
          403,
        )
      const session = await db.rpc('org05_session')
      if (session.error || session.data?.uid !== user.id || !session.data.sid)
        return reply({ error: 'Session indisponible. Reconnecte-toi.' }, 403)
      const accepted = await admin.rpc('org05_accept', {
        p_hash,
        p_uid: user.id,
        p_sid: session.data.sid,
      })
      if (accepted.error?.code === '42501')
        return reply(
          {
            error:
              'Invitation indisponible, profil suspendu ou compte déjà rattaché. Contacte ton organisateur.',
          },
          409,
        )
      if (accepted.error || !accepted.data) throw Error()
      return reply({ ok: true })
    } finally {
      await db.auth.signOut({ scope: 'local' }).catch(() => {})
    }
  } catch {
    return reply(
      { error: 'Résultat non confirmé. Vérifie ton accès à Looga Scan avant de réessayer.' },
      503,
    )
  }
}
