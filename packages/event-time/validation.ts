import { parseInstant } from './conversion';
export { validateTimezone } from './conversion';
export function validateEventDuration(start: string|null|undefined,end: string|null|undefined,required=false): boolean {
  const s=parseInstant(start), e=parseInstant(end);
  if (start!=null && s===null || end!=null && e===null) return false;
  if (end==null) return !required;
  return s!==null && e!==null && e>s;
}
// Duration in milliseconds, never inferred when the end is missing.
export function getEventDuration(start: string|null|undefined,end: string|null|undefined): number|null {
  const s=parseInstant(start), e=parseInstant(end);
  return s!==null && e!==null && e>s ? e-s:null;
}
