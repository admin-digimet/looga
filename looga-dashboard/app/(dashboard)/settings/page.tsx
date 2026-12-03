import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import SettingsClient from './SettingsClient'
import './settings.css'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user || authError) redirect('/login')
  const { data: organizer, error } = await supabase.from('organizers')
    .select('id,name,logo_url').eq('user_id', user.id).single()
  return <div className="pro-settings">
    <header><h1>Paramètres</h1><p>Gère les informations de ton organisation.</p></header>
    {error || !organizer ? <p role="alert" className="settings-error">Organisation indisponible. Actualise la page pour réessayer.</p> :
      <SettingsClient key={organizer.id} initialName={organizer.name ?? ''} initialLogoUrl={organizer.logo_url ?? null} organizerId={organizer.id}/>}
  </div>
}
