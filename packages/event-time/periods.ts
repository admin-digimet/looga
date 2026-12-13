import { localParts,parseInstant,toEventTimestamp } from './conversion';
import { DEFAULT_TIMEZONE,type Period,type PeriodBounds } from './types';
export function getEventPeriodBounds(period:Period,asOf:string,zone=DEFAULT_TIMEZONE):PeriodBounds|null {
  const n=parseInstant(asOf),p=n===null?null:localParts(n,zone); if(!p)return null;
  if(period==='all')return {};
  const day=new Date(p.date+'T00:00:00Z'), shift=(d:Date,k:number)=>new Date(d.getTime()+k*86400000);
  let from=day,to=shift(day,1),time='00:00';
  switch(period){
    case 'today':break;
    case 'tonight':time='18:00';break;
    case 'weekend':{const d=day.getUTCDay();from=shift(day,d===0?-2:d===6?-1:5-d);to=shift(from,3);time='18:00';break;}
    case 'week':to=shift(day,7);break;
    case 'month':{to=new Date(day);const dom=to.getUTCDate();to.setUTCDate(1);to.setUTCMonth(to.getUTCMonth()+1);const last=new Date(to);last.setUTCMonth(last.getUTCMonth()+1);last.setUTCDate(0);to.setUTCDate(Math.min(dom,last.getUTCDate()));break;}
    default:return null;
  }
  const gte=toEventTimestamp(from.toISOString().slice(0,10),time,zone),lt=toEventTimestamp(to.toISOString().slice(0,10),'00:00',zone);
  return gte&&lt?{gte,lt}:null;
}
