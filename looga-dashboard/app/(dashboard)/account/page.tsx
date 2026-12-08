import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AccountWorkspace } from './AccountLogout'
import { accountContact, accountProviders } from '../../../lib/dashboard/account'
import './account.css'
import '../settings/settings.css'

export default async function AccountPage() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user || authError) redirect('/login')
  const { data: profile, error } = await supabase.from('profiles')
    .select('name,email,phone,avatar_url,role').eq('id', user.id).single()
  if (!error && profile && profile.role !== 'organizer') redirect('/login?error=not_organizer')
  const name = error ? '' : profile?.name?.trim() || ''
  const avatar = error ? null : profile?.avatar_url ?? null
  const email = accountContact(error ? null : profile?.email, user.email, user.email_confirmed_at, 'email', !error && !!profile)
  const phone = accountContact(error ? null : profile?.phone, user.phone, user.phone_confirmed_at, 'phone', !error && !!profile)
  const providers = accountProviders(user.app_metadata?.providers, user.app_metadata?.provider)
  return <div className="pro-account">
    <header><h1>Mon compte</h1><p>Gère ton identité personnelle.</p></header>
    {(error || !profile) && <p className="account-error" role="alert">Profil personnel indisponible. Actualise la page pour réessayer.</p>}
    <AccountWorkspace name={name} avatar={avatar} email={email} phone={phone} providers={providers} available={!error&&!!profile}/>
  </div>
}
