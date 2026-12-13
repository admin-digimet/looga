import { DEFAULT_TIMEZONE, type EventTemporalData } from './types';
export function validateTimezone(zone: unknown): zone is string {
  if (typeof zone !== 'string' || !zone || /^[+-]/.test(zone)) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: zone }); return true; } catch { return false; }
}
function wall(date: string, time: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time) || date.startsWith('0000')) return null;
  const iso = date+'T'+(time.length === 5 ? time + ':00' : time)+'Z';
  const n = Date.parse(iso);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0,19) === iso.slice(0,19) ? n : null;
}
export function localParts(ms: number, zone: string): {date:string;time:string} | null {
  if (!Number.isFinite(ms) || !validateTimezone(zone)) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(ms);
    const p = (k: string) => parts.find(x=>x.type===k)?.value ?? '';
    return {date:p('year').padStart(4,'0')+'-'+p('month')+'-'+p('day'),time:p('hour')+':'+p('minute')+':'+p('second')};
  } catch { return null; }
}
export function toEventTimestamp(date: string, time: string, zone = DEFAULT_TIMEZONE): string | null {
  const match = /^(\d{2}:\d{2}(?::\d{2})?)(?:\.(\d{1,3}))?$/.exec(time);
  if (!match || (match[2] && match[1].length !== 8)) return null;
  const fraction = Number((match[2] ?? '').padEnd(3,'0'));
  const target = wall(date,match[1]);
  if (target===null || !validateTimezone(zone)) return null;
  const candidates = new Set<number>();
  for (let h=-36;h<=36;h+=6) {
    const sample=target+h*3600000, p=localParts(sample,zone);
    if (!p) continue;
    const w=wall(p.date,p.time);
    if (w===null) continue;
    const candidate=target-(w-sample), actual=localParts(candidate,zone);
    if (actual && wall(actual.date,actual.time)===target) candidates.add(candidate);
  }
  return candidates.size===1 ? new Date([...candidates][0]+fraction).toISOString() : null;
}
export function parseInstant(value: unknown): number | null {
  if (typeof value!=='string') return null;
  const m=/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d{1,6})?(Z|[+-]\d{2}:\d{2})$/i.exec(value);
  if (!m || wall(m[1],m[2])===null) return null;
  const n=Date.parse(value); return Number.isFinite(n)?n:null;
}
export function resolveEventStart(event: EventTemporalData): string | null {
  if (event.start_at != null) { const n=parseInstant(event.start_at); return n===null?null:new Date(n).toISOString(); }
  return event.event_date && event.event_time ? toEventTimestamp(event.event_date,event.event_time,event.timezone??DEFAULT_TIMEZONE):null;
}
export function resolveEventEnd(event: EventTemporalData): string | null {
  const n=parseInstant(event.end_at); return n===null?null:new Date(n).toISOString();
}
export function getLegacyEventFields(start: string, zone=DEFAULT_TIMEZONE): {event_date:string;event_time:string} | null {
  const n=parseInstant(start), p=n===null?null:localParts(n,zone);
  if(n===null||!p)return null;
  const ms=new Date(n).getUTCMilliseconds();
  return {event_date:p.date,event_time:p.time+(ms?'.'+String(ms).padStart(3,'0').replace(/0+$/,''):'')};
}
