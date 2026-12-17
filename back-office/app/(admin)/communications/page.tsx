import { requireAdmin, requireSuperAdmin } from '@/lib/api/admin-guard'
import Communications from './Communications'
export default async function Page() {
  try {
    requireSuperAdmin(await requireAdmin())
  } catch {
    return <p role="alert">Accès réservé aux super-administrateurs avec authentification renforcée.</p>
  }
  return <Communications />
}
