export const CONFIRMED_TICKET_STATUSES = ['valid', 'used'] as const
export const PARTICIPANT_PAGE_SIZE = 20
export const DATABASE_PAGE_SIZE = 1000

export type ConfirmedParticipant = {
  id: string
  user_id: string | null
  reservation_id: string | null
  quantity: number
}

export type ParticipantStats = {
  buyers: number
  reservations: number
  places: number
  admissions: null
}

/** PostgREST limits each response. A failed page invalidates the whole result. */
export async function loadAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown; count?: number|null }>,
): Promise<T[] | null> {
  const rows: T[] = []
  const seen=new Set<string>()
  let expected:number|undefined
  try {
    for (let from = 0; ; from += DATABASE_PAGE_SIZE) {
      const { data, error, count } = await fetchPage(from, from + DATABASE_PAGE_SIZE - 1)
      if (error || !data) return null
      if(count!=null){
        expected??=count
        if(count!==expected)return null
      }
      for(const row of data){
        const id=(row as {id?:string}).id
        if(id && seen.has(id))return null
        if(id)seen.add(id)
        rows.push(row)
      }
      if(expected!==undefined && data.length<DATABASE_PAGE_SIZE && rows.length!==expected)return null
      if (data.length < DATABASE_PAGE_SIZE) return rows
    }
  } catch {
    return null
  }
}

export function aggregateConfirmedParticipants(rows: ConfirmedParticipant[]): ParticipantStats | null {
  const buyers = new Set<string>()
  const reservations = new Set<string>()
  let places = 0
  for (const row of rows) {
    if (!row.id || !Number.isSafeInteger(row.quantity) || row.quantity <= 0) return null
    if (row.user_id) buyers.add(row.user_id)
    reservations.add(row.reservation_id || row.id)
    places += row.quantity
    if (!Number.isSafeInteger(places)) return null
  }
  return { buyers: buyers.size, reservations: reservations.size, places, admissions: null }
}

export function csvSafeText(value: unknown): string {
  const text = typeof value === 'string'
    ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()
    : typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
  return /^[=+@\-\t\r]/.test(text) ? `'${text}` : text
}

export function csvCell(value: unknown): string {
  return `"${String(value ?? '').replaceAll('"', '""')}"`
}
