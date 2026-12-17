import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountWorkspace } from './AccountLogout'
import { accountContact, accountProviders } from '../../../lib/dashboard/account'
import './account.css'
import '../settings/settings.css'

export default async function AccountPage() {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (!user || authError) redirect('/login')
  const { data: profile, error } = await supabase
    .from('profiles')
    .select('name,phone,avatar_url,role,is_active')
    .eq('id', user.id)
    .single()
  if (
    (!error && profile && !['organizer', 'staff'].includes(profile.role)) ||
    profile?.is_active === false
  )
    redirect('/login?error=not_organizer')
  // CV20: isolate optional-field failures, using only the authenticated user's row.
  const fallback =
    error || !profile
      ? await Promise.all([
          supabase.from('profiles').select('name,role').eq('id', user.id).single(),
          supabase.from('profiles').select('avatar_url').eq('id', user.id).single(),
          supabase.from('profiles').select('email').eq('id', user.id).single(),
          supabase.from('profiles').select('phone').eq('id', user.id).single(),
        ])
      : null
  const identity = fallback?.[0]
  if (
    identity &&
    !identity.error &&
    identity.data &&
    !['organizer', 'staff'].includes(identity.data.role)
  )
    redirect('/login?error=not_organizer')
  const available = fallback ? !!identity?.data && !identity.error : !!profile && !error
  const name = available ? (fallback ? identity?.data?.name : profile?.name)?.trim() || '' : ''
  const avatar = fallback
    ? fallback[1].error
      ? null
      : (fallback[1].data?.avatar_url ?? null)
    : (profile?.avatar_url ?? null)
  const email = accountContact(
    fallback ? (fallback[2].error ? null : fallback[2].data?.email) : undefined,
    user.email,
    user.app_metadata?.auth01_email_unverified ? null : user.email_confirmed_at,
    'email',
    fallback ? !fallback[2].error && !!fallback[2].data : available,
  )
  const phone = accountContact(
    user.phone || (fallback ? (fallback[3].error ? null : fallback[3].data?.phone) : profile?.phone),
    user.phone,
    user.phone_confirmed_at,
    'phone',
    fallback ? !fallback[3].error && !!fallback[3].data : available,
  )
  const providers = accountProviders(user.app_metadata?.providers, user.app_metadata?.provider)
  const server =
    profile && !error && profile.is_active === true ? await import('@/lib/personal-server') : null
  const ctx = server ? await server.personalContext().catch(() => null) : null
  const privatePhone = !user.phone && ctx
    ? (await supabase.rpc('auth01_contact')).data
    : null
  const base =
    process.env.NEXT_PUBLIC_WEBAPP_URL ||
    (process.env.VERCEL_ENV === 'preview' ? 'https://looga-webapp-git-develop-digi-met.vercel.app' : '')
  if (profile?.role === 'staff' && !ctx) return <p role="alert">Accès personnel indisponible.</p>
  return (
    <div className="pro-account">
      <header>
        <h1>Mon compte</h1>
        <p>Gère ton identité personnelle et sécurise ton compte.</p>
      </header>
      {!available && (
        <p className="account-error" role="alert">
          Profil personnel indisponible. Actualise la page pour réessayer.
        </p>
      )}
      <AccountWorkspace
        key={user.id}
        name={name}
        avatar={avatar}
        initial={ctx?.saved}
        role={profile?.role === 'staff' ? 'Agent' : 'Organisateur'}
        web={base}
        sms={!!server?.sms}
        mail={!!server?.mail}
        pendingEmail={user.new_email}
        pendingPhone={user.new_phone}
        email={email}
        phone={privatePhone ? {value:privatePhone,status:'Non vérifié'} : phone}
        providers={providers}
        available={available}
      />
    </div>
  )
}
