import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import AccountLogout, { AccountAvatar } from './AccountLogout'
import { accountContact, accountProviders } from '../../../lib/dashboard/account'
import './account.css'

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
    <section className="account-identity" aria-label="Identité personnelle">
      <AccountAvatar url={avatar} name={name} />
      <h2>{name || 'Mon profil'}</h2><p>Organisateur</p>
    </section>
    <section className="account-panel" aria-labelledby="account-info">
      <h2 id="account-info">Informations personnelles</h2>
      <dl><div><dt>Nom complet</dt><dd>{name || (error ? 'Indisponible' : 'Non renseigné')}</dd></div>
        {([['Adresse e-mail', email], ['Téléphone', phone]] as const).map(([label, contact]) => <div key={label}><dt>{label}</dt><dd>{contact.value || (error || !profile ? 'Indisponible' : 'Non renseigné')}</dd>{contact.status && <dd className="account-contact-status" data-status={contact.status}>{contact.status}</dd>}</div>)}
      </dl>
      <p className="account-note">La modification des informations personnelles n’est pas disponible actuellement.</p>
    </section>
    <section className="account-panel" aria-labelledby="account-security">
      <h2 id="account-security">Sécurité</h2>
      <dl><div><dt>Fournisseur de connexion</dt><dd>{providers.join(' · ') || 'Information indisponible'}</dd></div></dl>
    </section>
    <AccountLogout />
  </div>
}
