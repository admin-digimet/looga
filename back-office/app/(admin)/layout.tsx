import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/Sidebar'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .single()

  if (!profile || (profile.role !== 'admin' && profile.role !== 'super_admin') || !profile.is_active) {
    await supabase.auth.signOut()
    redirect('/login?error=not_admin')
  }

  const { data: aal, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (assuranceError || !aal) redirect('/login/verify')
  if (aal.nextLevel === 'aal2' && aal.currentLevel === 'aal1') {
    redirect('/login/verify')
  }
  if (aal.currentLevel !== 'aal2') {
    redirect('/setup-mfa')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-base-100">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
