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

export function formatEventHours(e:EventTemporalData):string {
 const zone=e.timezone??DEFAULT_TIMEZONE;
 const start=resolveEventStart(e),end=resolveEventEnd(e);
 const clock=(iso:string|null)=>{const n=parseInstant(iso);if(n===null||!validateTimezone(zone))return '';const parts=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(n);const h=parts.find(p=>p.type==='hour')?.value,m=parts.find(p=>p.type==='minute')?.value;return h&&m?h+'h'+(m==='00'?'':m):'';};
 const from=clock(start);if(!from)return '';
 const a=parseInstant(start),b=parseInstant(end),to=a!==null&&b!==null&&b>a?clock(end):'';
 return from+(to?'-'+to:'');
}
