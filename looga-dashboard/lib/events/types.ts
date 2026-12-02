export type PublicationStatus = 'draft' | 'published' | 'past' | 'cancelled'
export type Lifecycle = 'draft' | 'upcoming' | 'live' | 'past' | 'cancelled' | 'unknown'
export type ScenarioId = 'S01'|'S02'|'S03'|'S04'|'S05'|'S06'|'S07'|'S08'|'S09'|'S10'|'S11'|'S12'|'S13'|'S14'|'S15'
export interface DemoEvent { id:string; title:string; category:string; location:string; startsAt:string|null; endsAt:string|null; status:PublicationStatus; imageUrl:string|null; configuration:{info:boolean; location:boolean; media:boolean; ticketing:boolean} }
export interface TicketType { id:string; eventId:string; name:string; price:number; capacity:number }
export interface Reservation { id:string; eventId:string; ticketTypeId:string; buyerId:string; buyerName:string; quantity:number; unitPrice:number; confirmedAt:string; status:'confirmed'|'cancelled'|'pending' }
export interface Agent { id:string; name:string; active:boolean }
export interface Assignment { eventId:string; agentId:string; assignedAt:string; removedAt:string|null }
export interface Scan { id:string; eventId:string; reservationId:string|null; agentId:string; at:string; result:'valid'|'duplicate'|'invalid'; admittedQuantity:number }
export interface Dataset { asOf:string; events:DemoEvent[]; ticketTypes:TicketType[]; reservations:Reservation[]; agents:Agent[]; assignments:Assignment[]; scans:Scan[] }
export type DemoResult = {kind:'ready'; data:Dataset} | {kind:'unavailable'; message:string}
export interface DemoProvider { load(id:ScenarioId):DemoResult }
