import { parseInstant,resolveEventStart,resolveEventEnd,validateTimezone } from './conversion';
import { DEFAULT_TIMEZONE,type EventTemporalData } from './types';
function format(value:string|null,zone:string):string|null {
  const n=parseInstant(value); if(n===null||!validateTimezone(zone)) return null;
  return new Intl.DateTimeFormat('fr-FR',{timeZone:zone,dateStyle:'medium',timeStyle:'short'}).format(n);
}
export function formatEventStart(e:EventTemporalData):string|null {return format(resolveEventStart(e),e.timezone??DEFAULT_TIMEZONE);}
export function formatEventEnd(e:EventTemporalData):string|null {return format(resolveEventEnd(e),e.timezone??DEFAULT_TIMEZONE);}
export function formatEventRange(e:EventTemporalData):string|null {
  const s=formatEventStart(e),end=formatEventEnd(e); return s?s+' – '+(end??'Fin à définir'):null;
}
