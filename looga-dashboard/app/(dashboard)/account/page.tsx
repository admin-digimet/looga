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
  const primary = await supabase
    .from('profiles')
    .select('name,avatar_url,role,is_active')
    .eq('id', user.id)
    .single()
  // CV20: an optional avatar must not prevent loading the authenticated identity.
  const {data:profile,error} = primary.error || !primary.data
    ? await supabase.from('profiles').select('name,role,is_active').eq('id',user.id).single()
    : primary
  if (
    (!error && profile && !['organizer', 'staff'].includes(profile.role)) ||
    profile?.is_active === false
  )
    redirect('/login?error=not_organizer')
  const available = !!profile && !error && profile.is_active === true
  const name = profile?.name?.trim() || ''
  const avatar = primary.error ? null : primary.data?.avatar_url ?? null
  const email = accountContact(null,user.email,
    user.app_metadata?.auth01_email_unverified ? null : user.email_confirmed_at,'email')
  const providers = accountProviders(user.app_metadata?.providers, user.app_metadata?.provider)
  const server = available ? await import('@/lib/personal-server') : null
  const ctx = server ? await server.personalContext().catch(() => null) : null
  const contact = ctx ? await ctx.contact() : null
  const historical = ctx && contact?.error && profile?.role === 'organizer'
    ? (await supabase.rpc('auth01_contact')).data : null
  const phone = accountContact(contact?.data || historical, user.phone, null, 'phone', !!contact && !contact.error)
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
        email={email}
        phone={phone} canEditPhone={!!contact && !contact.error}
        providers={providers}
        available={available}
      />
    </div>
  )
}
