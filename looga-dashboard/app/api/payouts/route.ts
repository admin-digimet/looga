import { authorizeFinancial, financialFailure, validPayout } from '@/lib/financial-server'
import { reply } from '@/lib/team-server'
import { GET as readWallet } from '../wallet/route'

export const dynamic = 'force-dynamic'

export async function GET() {
  return readWallet()
}

export async function POST(request: Request) {
  try {
    await authorizeFinancial('financial.request_payout')
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return reply({error:'Format non accepté.'},415)
    const body: unknown = await request.json().catch(() => null)
    if (!validPayout(body)) return reply({error:'Paramètres invalides.'},400)
    // SEC-CR03: no fallback to a non-atomic insert. No payment was requested.
    return reply({error:'Demandes suspendues. Aucune demande créée.'},409)
  } catch (error) {
    return financialFailure(error)
  }
}
