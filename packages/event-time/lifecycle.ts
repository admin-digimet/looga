import { parseInstant,resolveEventStart,resolveEventEnd } from './conversion';
import type { EventTemporalData,Lifecycle } from './types';
export function getEventLifecycle(event: EventTemporalData, asOf: string): Lifecycle {
  if(event.status==='draft'||event.status==='cancelled') return event.status;
  const now=parseInstant(asOf), s=parseInstant(resolveEventStart(event)), e=parseInstant(resolveEventEnd(event));
  if(now===null||s===null||(event.end_at!=null&&e===null)||(e!==null&&e<=s)) return 'unknown';
  if(now<s) return 'upcoming';
  return e===null?'unknown':now<e?'live':'past';
}

/** Known end is an exclusive cutoff; unknown legacy end is not invented. */
export function eventHasEnded(event:EventTemporalData,now=Date.now()):boolean {
 const end=parseInstant(resolveEventEnd(event));
 return end!==null&&Number.isFinite(now)&&now>=end;
}
/** PostgREST predicate for public lists, composed with other OR groups via AND. */
export function publicActiveFilter(now=new Date().toISOString()):string {
 if(parseInstant(now)===null)throw new Error('Invalid reference time');
 const iso=new Date(parseInstant(now)!).toISOString();
 return 'or(end_at.gt.'+iso+',and(end_at.is.null,event_date.gte.'+iso.slice(0,10)+'))';
}
