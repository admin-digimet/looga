import { requireAdmin, requireSuperAdmin } from '@/lib/api/admin-guard'
import Review from './Review'
export default async function Page() {
  try {
    requireSuperAdmin(await requireAdmin())
  } catch {
    return <p role="alert">Accès réservé aux super-administrateurs avec authentification renforcée.</p>
  }
  return <Review />
}
