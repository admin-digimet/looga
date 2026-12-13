import { parseInstant,resolveEventStart,resolveEventEnd } from './conversion';
import type { EventTemporalData,Lifecycle } from './types';
export function getEventLifecycle(event: EventTemporalData, asOf: string): Lifecycle {
  if(event.status==='draft'||event.status==='cancelled') return event.status;
  const now=parseInstant(asOf), s=parseInstant(resolveEventStart(event)), e=parseInstant(resolveEventEnd(event));
  if(now===null||s===null||(event.end_at!=null&&e===null)||(e!==null&&e<=s)) return 'unknown';
  if(now<s) return 'upcoming';
  return e===null?'unknown':now<e?'live':'past';
}
