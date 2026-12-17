import {InboxProvider,TopBell} from '@/components/notifications/Inbox'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import HybridNavigation from '@/components/layout/HybridNavigation'
import '@/components/layout/hybrid-navigation.css'
import AutoRefresh from '@/components/AutoRefresh'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  // Vérifier le rôle organisateur
  const { data: profile } = await supabase
    .from('profiles')
    .select('role,is_active')
    .eq('id', user.id)
    .single()

  if (!profile?.is_active) redirect('/login?error=not_organizer')
  if(profile?.role==='staff')redirect('/auth/personal')
  if (!profile || profile.role !== 'organizer') {

    redirect('/login?error=not_organizer')
  }

  const { data: organization } = await supabase.from('organizers')
    .select('id').eq('user_id', user.id).eq('is_suspended', false).single()
  if (!organization) redirect('/login?error=not_organizer')

  return (
    <div className="looga-pro-shell">
      <AutoRefresh intervalMs={60_000} />
      <HybridNavigation />
      <main className="looga-pro-content flex flex-col">
        <InboxProvider uid={user.id} key={user.id}><TopBell/>{children}</InboxProvider>
      </main>
    </div>
  )
}
