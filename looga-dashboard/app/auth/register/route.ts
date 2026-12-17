import { createAdminClient, createClient } from '@/lib/supabase/server'
import { documents, parse } from '@/lib/register/live'
import { NextRequest, NextResponse } from 'next/server'

const reply = (status: number, message: string) =>
  NextResponse.json(
    { message },
    { status, headers: { 'Cache-Control': 'private, no-store' } },
  )
export async function POST(req: NextRequest) {
  if (
    req.headers.get('origin') !== req.nextUrl.origin ||
    req.headers.get('content-type')?.split(';')[0] !== 'application/json'
  )
    return reply(403, 'Requête refusée.')
  const unavailable = () =>
    reply(503, 'Inscription indisponible pour le moment. Réessaie plus tard.')
  try {
    const data = await req.text()
    if (data.length > 4096) return reply(413, 'Formulaire trop volumineux.')
    const input = parse(JSON.parse(data), documents())
    if (!input)
      return reply(
        400,
        'Vérifie les informations saisies et les conditions applicables.',
      )
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!
    if (
      ![
        'https://qkmfnrwqjmecpkgbjfjk.supabase.co',
        'https://pqecuknwvwgdjjemfyjk.supabase.co',
      ].includes(url)
    )
      return unavailable()
    const db = await createClient()
    if ((await db.auth.getUser()).data.user)
      return reply(409, 'Déconnecte-toi avant de créer un autre compte.')
    const settings = await fetch(url + '/auth/v1/settings', {
      cache: 'no-store',
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
    })
    if (!settings.ok) return unavailable()
    const policy = await settings.json()
    if (policy.disable_signup !== false || policy.external?.email !== true)
      return unavailable()
    const admin = createAdminClient()
    const { email, password, profile } = input
    const { data: k, error } = await admin.rpc('auth01_prepare', {
      x: { ...profile, email },
    })
    if (error) return unavailable()
    if (!k)
      return reply(409, 'Une demande est en cours. Patiente quelques instants.')
    try {
      // GoTrue login eligibility is distinct from evidence of mailbox ownership.
      const result = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { auth01_intent: k },
        app_metadata: { auth01_email_unverified: true },
      })
      if (result.error || !result.data.user) {
        if (result.error?.status === 429)
          return reply(429, 'Patiente avant une nouvelle tentative.')
        if (result.error?.code === 'weak_password')
          return reply(400, 'Le service exige un mot de passe plus robuste.')
        return reply(
          409,
          'Inscription non confirmée. Si tu as déjà un compte, connecte-toi.',
        )
      }
      if (result.data.user.app_metadata?.auth01_email_unverified !== true)
        return unavailable()
      const login = await db.auth.signInWithPassword({ email, password })
      if (
        login.error ||
        !login.data.session ||
        login.data.user?.id !== result.data.user.id
      ) {
        await db.auth.signOut({ scope: 'local' })
        return reply(503, 'Connexion interrompue. Essaie de te connecter.')
      }
      const user = (await db.auth.getUser()).data.user
      const { data: phone, error: denied } = await db.rpc('auth01_contact')
      if (
        !user ||
        user.id !== result.data.user.id ||
        denied ||
        phone !== profile.phone
      ) {
        await db.auth.signOut({ scope: 'local' })
        return reply(503, 'Session non confirmée. Essaie de te connecter.')
      }
      return reply(201, 'Compte créé.')
    } finally {
      // The trigger consumes successful intents. Expiry covers network failures.
      try {
        await admin.rpc('auth01_cancel', { k })
      } catch {}
    }
  } catch {
    return unavailable()
  }
}
