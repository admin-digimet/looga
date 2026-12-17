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
    .select('role')
    .eq('id', user.id)
    .single()

  if(profile?.role==='staff')redirect('/auth/personal')
  if (!profile || profile.role !== 'organizer') {
    await supabase.auth.signOut()
    redirect('/login?error=not_organizer')
  }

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
