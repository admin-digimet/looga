export type Management = 'history' | 'create' | 'activate' | 'deactivate' | 'assign' | 'remove'
export type Operation =
  | Management
  | 'scan.login'
  | 'event.read'
  | 'ticket.read'
  | 'ticket.validate'
  | 'log.read'
  | 'finance'
  | 'statistics'
  | 'participants.export'
  | 'settings'
  | 'invite'
export type Actor = {
  uid: string
  profile: { id: string; role: string; is_active: boolean }
  org: { id: string; user_id: string; is_approved: boolean; is_suspended: boolean }
}
export type Scope = {
  account: { id: string; user_id: string; organizer_id: string; is_active: boolean }
  event?: { id: string; organizer_id: string; state: string }
  assignment?: { event_id: string; staff_id: string }
  ticketEventId?: string
}
export function authorizedOrganization(org: Actor['org']) {
  return !!org.id && org.is_approved === true && org.is_suspended === false
}
// Organizer policy only. No assertion about an external scanner's session.
export function permits(actor: Actor, op: Operation, scope?: Scope) {
  const { uid, profile, org } = actor
  if (!uid || !org.id || profile.id !== uid || profile.is_active !== true) return false
  const approved = authorizedOrganization(org)
  if (profile.role === 'organizer' && uid === org.user_id) {
    if (op === 'history') return true
    if (!approved) return false
    if (op === 'create') return true
    if (
      !scope?.account.id ||
      !scope.account.user_id ||
      scope.account.organizer_id !== org.id ||
      scope.account.user_id === uid
    )
      return false
    if (op === 'activate' || op === 'deactivate') return true
    return (
      (op === 'remove' || (op === 'assign' && scope.account.is_active === true)) &&
      !!scope.event?.id &&
      scope.event.organizer_id === org.id &&
      ['draft', 'upcoming', 'live'].includes(scope.event.state)
    )
  }
  if (
    !approved ||
    profile.role !== 'staff' ||
    !scope ||
    !scope.account.id ||
    scope.account.user_id !== uid ||
    scope.account.is_active !== true ||
    scope.account.organizer_id !== org.id
  )
    return false
  if (op === 'scan.login') return true
  const { event, assignment } = scope
  if (
    !event?.id ||
    event.organizer_id !== org.id ||
    assignment?.staff_id !== scope.account.id ||
    assignment.event_id !== event.id ||
    !['upcoming', 'live'].includes(event.state)
  )
    return false
  if (op === 'ticket.read' || op === 'ticket.validate') return scope.ticketEventId === event.id
  return op === 'event.read' || op === 'log.read'
}
