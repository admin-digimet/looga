import { parseInstant,resolveEventStart,resolveEventEnd,formatEventRange } from './index';
export interface TicketTime { eventDate?:string;eventTime?:string;eventStartAt?:string|null;eventEndAt?:string|null;eventTimezone?:string|null }
export function ticketTemporal(t:TicketTime){return {event_date:t.eventDate,event_time:t.eventTime,start_at:t.eventStartAt,end_at:t.eventEndAt,timezone:t.eventTimezone}}
export function ticketStart(t:TicketTime):number|null{return parseInstant(resolveEventStart(ticketTemporal(t)))}
export function ticketHasEnded(t:TicketTime,now=Date.now()):boolean {const e=parseInstant(resolveEventEnd(ticketTemporal(t))),s=ticketStart(t);return e!==null&&s!==null&&e>s&&now>=e}
export function formatTicketRange(t:TicketTime){return formatEventRange(ticketTemporal(t))}
