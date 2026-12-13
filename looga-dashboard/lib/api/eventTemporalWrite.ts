import { DEFAULT_TIMEZONE, getLegacyEventFields, parseInstant, toEventTimestamp, validateEventDuration, validateTimezone } from '../../../packages/event-time'
type Fields = Record<string, unknown>
type Result = { ok: true; fields: { start_at: string; end_at: string | null; timezone: string; event_date: string; event_time: string } } | { ok: false; error: string }
const fail = (error: string): Result => ({ ok: false, error })
const has = (o: Fields, k: string) => Object.prototype.hasOwnProperty.call(o,k)
export function normalizeEventWrite(input: Fields, current: Fields = {}): Result {
  const zone = has(input,'timezone') ? input.timezone : current.timezone ?? DEFAULT_TIMEZONE
  if (!validateTimezone(zone)) return fail('Fuseau horaire invalide.')
  const legacyChanged = has(input,'event_date') || has(input,'event_time')
  const date = has(input,'event_date') ? input.event_date : current.event_date
  const time = has(input,'event_time') ? input.event_time : current.event_time
  let start: string | null
  if (has(input,'start_at')) {
    const n = parseInstant(input.start_at)
    start = n === null ? null : new Date(n).toISOString()
    if (start && legacyChanged) {
      const legacy = getLegacyEventFields(start,zone)
      if ((has(input,'event_date') && input.event_date !== legacy?.event_date) ||
          (has(input,'event_time') && (typeof input.event_time !== 'string' || !legacy || (input.event_time.length === 5 ? input.event_time + ':00' : input.event_time.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '')) !== legacy.event_time))) return fail('Les dates de début sont incohérentes.')
    }
  } else if (legacyChanged || current.start_at == null) {
    start = typeof date === 'string' && typeof time === 'string' ? toEventTimestamp(date,time,zone) : null
  } else {
    const n = parseInstant(current.start_at)
    start = n === null ? null : new Date(n).toISOString()
  }
  if (!start) return fail('Renseigne une date de début valide.')
  const rawEnd = has(input,'end_at') ? input.end_at : current.end_at
  const endMs = parseInstant(rawEnd)
  if (rawEnd != null && endMs === null) return fail('Renseigne une date de fin valide.')
  const end = endMs === null ? null : new Date(endMs).toISOString()
  if (!validateEventDuration(start,end)) return fail('La fin doit être postérieure au début.')
  const legacy = getLegacyEventFields(start,zone)
  if (!legacy) return fail('Date de début invalide.')
  return {ok:true,fields:{start_at:start,end_at:end,timezone:zone,...legacy}}
}
