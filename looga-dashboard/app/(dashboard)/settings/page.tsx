import { redirect } from 'next/navigation'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { lab } from '@/lib/org07-media'
import SettingsClient from './SettingsClient'
import LegacySettings from './LegacySettings'
import './settings.css'
import './org07.css'

export default async function SettingsPage() {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) redirect('/login')
  const { data: o } = await db
    .from('organizers')
    .select('id,name,logo_url,is_suspended,is_approved')
    .eq('user_id', user.id)
    .single()
  const admin = createAdminClient()
  const result =
    o && !o.is_suspended
      ? await admin.rpc('org07_manage', { p_actor: user.id, p_action: 'read', p_input: { id: o.id } })
      : null
  const base =
    process.env.NEXT_PUBLIC_WEBAPP_URL ||
    (process.env.VERCEL_ENV === 'preview'
      ? process.env.VERCEL_GIT_COMMIT_REF === 'feature/org07-settings-finalization'
        ? 'https://looga-webapp-git-feature-org07-settings-finalization-digi-met.vercel.app'
        : 'https://looga-webapp-git-develop-digi-met.vercel.app'
      : '')
  return (
    <div className="pro-settings">
      <header>
        <h1>Paramètres</h1>
        <p>Gère les informations de ton organisation.</p>
      </header>
      {result?.data ? (
        <SettingsClient
          initial={result.data}
          lab={lab}
          url={base && o?.is_approved ? base + '/organisateur/' + o.id : ''}
        />
      ) : o && result?.error?.code === 'PGRST202' ? (
        <LegacySettings initialName={o.name} initialLogoUrl={o.logo_url} organizerId={o.id} />
      ) : (
        <p role="alert">Organisation indisponible. Actualise la page pour réessayer.</p>
      )}
    </div>
  )
}
