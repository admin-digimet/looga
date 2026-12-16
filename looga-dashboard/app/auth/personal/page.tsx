import { createClient } from '@/lib/supabase/server'
import AccountPage from '../../(dashboard)/account/page'
import Login from './Login'
export default async function Personal() {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return <Login />
  return <AccountPage />
}
