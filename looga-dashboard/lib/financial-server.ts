import { owner, deny, AccessError, reply } from './team-server'
import { authorizedOrganization } from './team/live-access'
import { emptyDestination, validateDestination } from './wallet/withdrawal'

type Operation = 'financial.read' | 'financial.request_payout' | 'financial.read_documents'
  | 'financial.manage_destination' | 'financial.admin_review'

export async function authorizeFinancial(operation: Operation) {
  if (operation !== 'financial.read' && operation !== 'financial.request_payout') deny(403)
  const context = await owner()
  const { org } = context.actor
  if (org.is_suspended !== false) deny(403)
  if (operation === 'financial.request_payout' && !authorizedOrganization(org)) deny(403)
  return context
}

export function financialFailure(error: unknown) {
  return error instanceof AccessError
    ? reply({ error: error.message }, error.status)
    : reply({ error: 'Informations financières indisponibles.' }, 503)
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function exact(row: Record<string, unknown>, keys: string[]) {
  return Object.keys(row).length === keys.length && keys.every(k => Object.hasOwn(row, k))
}

export function validPayout(body: unknown): boolean {
  if (!record(body)) return false
  const { amount, method, phone_number, bank_details } = body
  if (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount <= 0 || amount > 2147483647) return false
  if (method === 'bank_transfer') {
    if (!exact(body, ['amount','method','bank_details']) || !record(bank_details)
      || !exact(bank_details, ['holder','bank','account'])) return false
    const { holder, bank, account } = bank_details
    return typeof holder === 'string' && typeof bank === 'string' && typeof account === 'string'
      && validateDestination({method, holder, bank, account, phone:''}).ok
  }
  return (method === 'wave' || method === 'orange_money' || method === 'mtn_momo')
    && exact(body, ['amount','method','phone_number']) && typeof phone_number === 'string'
    && validateDestination({...emptyDestination(method), phone:phone_number}).ok
}
