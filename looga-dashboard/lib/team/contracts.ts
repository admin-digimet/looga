export type Result = 'valid' | 'duplicate' | 'invalid'
export type EventStatus = 'draft' | 'upcoming' | 'live' | 'past' | 'cancelled' | 'invalid'
export type Agent = { id: string; org: string; first: string; last: string; email: string; active: boolean; created: number }
export type Event = { id: string; org: string; title: string; start: number|null; end: number|null; status: EventStatus }
export type Assignment = { agent: string; event: string; enabled: boolean }
export type Invitation = { id: string; org: string; first: string; last: string; email: string; event: string|null; status: 'pending'|'accepted'|'cancelled'|'expired'; sent: number; expires: number; sends: number[] }
export type Scan = { id: string; org: string; agent: string; event: string; at: number; result: Result; reference: string|null }
export type Audit = { id: string; at: number; actor: string; action: string; agent: string|null; detail: string }
export type State = { org: string; now: number; agents: Agent[]; events: Event[]; assignments: Assignment[]; invitations: Invitation[]; scans: Scan[]; history: Audit[]; serial: number; scenario: string }
export type Period = '7'|'30'|'90'|'all'
export type Filters = { query: string; status: 'all'|'active'|'inactive'|'available'|'assigned'; assignment: 'all'|'assigned'|'unassigned'; event: string; activity: 'all'|'with'|'without'; sort: 'recent'|'old'|'az'|'za'|'scansDesc'|'scansAsc'|'events'|'last' }
export type Outcome = { state: State; ok: boolean; message: string; failed?: string[] }
export type Action =
 | { type:'invite'; first:string; last:string; email:string; event:string|null }
 | { type:'resend'|'cancel'|'accept'; id:string }
 | { type:'edit'; id:string; first:string; last:string }
 | { type:'assign'; event:string; agents:string[]; acknowledge:boolean }
 | { type:'remove'; event:string; agent:string; acknowledge:boolean }
 | { type:'status'; id:string; active:boolean; restore:string[]; acknowledge:boolean; reason:string }
 | { type:'tick'; minutes:number }
