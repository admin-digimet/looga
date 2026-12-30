import { parseCoordinates } from '../../../../packages/event-ui/coordinates';
import { normalizeCity, splitExistingLocation } from '../../../../packages/event-ui/city-catalog';
import { categoryKeys } from '../../../../packages/event-ui/category-catalog';
import { getEventPeriodBounds, getLegacyEventFields, publicActiveFilter, eventHasEnded } from '../../../../packages/event-time';
import { apiClient } from './client';
import { ENDPOINTS } from '@/constants/api';
import type { Event, EventCategory, PaginatedEvents } from '@/types/event';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const STRUCTURED_CITY = process.env.EXPO_PUBLIC_LOOGA_STRUCTURED_CITY === 'true';
const withCity = (select: string) => `is_location_secret,${STRUCTURED_CITY?"city,":""}${select}`;

interface GetEventsParams {
  page?: number;
  category?: EventCategory;
  search?: string;
}

function transformTicketType(raw: any) {
  return {
    id: raw.id,
    name: raw.name ?? '',
    description: raw.description,
    price: raw.price ?? 0,
    advantages: raw.advantages,
    stock: raw.stock_remaining ?? raw.stock ?? 0,
    soldOut: (raw.stock_remaining ?? raw.stock ?? 1) === 0,
  };
}

function transformEvent(raw: any): Event {
  return {
    id: raw.id,
    name: raw.title ?? raw.name ?? '',
    description: raw.description ?? '',
    category: raw.category ?? 'tout',
    startAt: raw.start_at ?? raw.startAt ?? null,
    endAt: raw.end_at ?? raw.endAt ?? null,
    timezone: raw.timezone ?? null,
    date: (raw.start_at ? getLegacyEventFields(raw.start_at,raw.timezone??undefined)?.event_date : null) ?? raw.event_date ?? raw.date ?? '',
    time: (raw.start_at ? getLegacyEventFields(raw.start_at,raw.timezone??undefined)?.event_time : null) ?? raw.event_time ?? raw.time ?? '',
    pricePublished: raw.price_published ?? raw.pricePublished ?? ((raw.min_price??raw.minPrice)!=null),
    location: raw.is_location_secret ? 'Lieu secret' : raw.location_name ?? raw.location ?? '',
    ...((raw.is_location_secret?null:parseCoordinates(raw.latitude,raw.longitude)) ?? {latitude:null,longitude:null}),
    city: raw.is_location_secret ? null : normalizeCity(raw.city) || splitExistingLocation(typeof raw.location_address === 'string' ? raw.location_address : '').city || null,
    image: raw.image_url ?? raw.image ?? '',
    organizerName: raw.organizer?.name ?? raw.organizerName ?? '',
    ticketTypes: (raw.ticket_types ?? raw.ticketTypes ?? []).map(transformTicketType),
    isSoldOut: raw.is_sold_out ?? raw.isSoldOut ?? false,
    minPrice: raw.min_price ?? raw.minPrice ?? 0,
    createdAt: raw.created_at ?? raw.createdAt ?? '',
    viewsCount: typeof raw.views_count === 'number' && Number.isFinite(raw.views_count) && raw.views_count >= 0 ? raw.views_count : null,
    publishedAt: raw.published_at ?? raw.publishedAt ?? undefined,
    status: raw.status ?? undefined,
    locationUrl: raw.is_location_secret ? '' : raw.location_url ?? raw.locationUrl ?? '',
  };
}

export async function getEvents(params: GetEventsParams = {}): Promise<PaginatedEvents> {
  if (categoryKeys(params.category).length) return searchEvents({category:params.category,q:params.search,page:params.page});
  const { data } = await apiClient.get<any>(ENDPOINTS.events, { params });
  const raw = Array.isArray(data) ? data : (data.data ?? []);
  return {
    data: raw.map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})),
    nextPage: data.nextPage ?? data.next_page ?? null,
    total: data.total ?? raw.length,
  };
}

const EVENT_SELECT =
  'id,organizer_id,title,description,category,event_date,event_time,start_at,end_at,timezone,image_url,status,is_sold_out,min_price,views_count,created_at,organizer:organizers(id,name,description,logo_url,website),ticket_types(id,name,price,stock_remaining,is_active)';

function pgrstHeaders(extra?: Record<string, string>) {
  return {
    apikey: ANON_KEY,
    Authorization: `Bearer ${ANON_KEY}`,
    ...extra,
  };
}

// « Autres événements » sous la carte de la page détail.
export async function getSimilarEvents(params: {
  category?: string;
  excludeId: string;
  limit?: number;
}): Promise<Event[]> {
  const { category, excludeId, limit = 6 } = params;
  let url = `${SUPABASE_URL}/rest/v1/events?status=eq.published&id=neq.${excludeId}&select=${encodeURIComponent(withCity(EVENT_SELECT))}&order=event_date.asc&limit=${limit}&and=${encodeURIComponent('('+publicActiveFilter()+')')}`;
  const group=categoryKeys(category);
  if (group.length) url += `&category=in.(${group.join(',')})`;

  const res = await fetch(url, { headers: pgrstHeaders() });
  if (!res.ok) return [];
  const raw = await res.json();
  return Array.isArray(raw) ? (await addPublicVenues(raw)).map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})) : [];
}

export type PricePreset = 'all' | 'free' | 'paid';
export type PeriodPreset = 'all' | 'today' | 'weekend' | 'week' | 'month';

export interface SearchEventsParams {
  cities?: string[];
  q?: string;
  category?: EventCategory;
  price?: PricePreset;
  period?: PeriodPreset;
  page?: number;
  pageSize?: number;
  locatedOnly?: boolean;
  signal?: AbortSignal;
}

// Use Abidjan market time for both clients, with a legacy fallback until cutover.
function periodFilter(preset: PeriodPreset | undefined): string | null {
  const range=getEventPeriodBounds(preset??'all',new Date().toISOString());
  if(!range?.gte||!range.lt)return null;
  const g=range.gte,l=range.lt,gd=g.slice(0,10),gt=g.slice(11,19),ld=l.slice(0,10),lt=l.slice(11,19);
  return `or(and(start_at.gte.${g},start_at.lt.${l}),and(start_at.is.null,or(event_date.gt.${gd},and(event_date.eq.${gd},event_time.gte.${gt})),or(event_date.lt.${ld},and(event_date.eq.${ld},event_time.lt.${lt}))))`;
}

export async function searchEvents(params: SearchEventsParams): Promise<PaginatedEvents> {
  const { q, cities, category, price, period, page = 1, pageSize = 20 } = params;

  const search = new URLSearchParams();
  search.set('status', 'eq.published');
  search.set('select', withCity(params.locatedOnly?'location_name,latitude,longitude,'+EVENT_SELECT:EVENT_SELECT));
  if (params.locatedOnly) { search.set('is_location_secret','eq.false');search.set('latitude','not.is.null'); search.set('longitude','not.is.null'); }

  const canonicalCities = [...new Set((cities ?? []).map(normalizeCity).filter(Boolean))];
  if (cities?.length && !canonicalCities.length) return { data: [], nextPage: null, total: 0 };
  if (canonicalCities.length) {
    if (STRUCTURED_CITY) search.set('city', `in.(${canonicalCities.join(',')})`);
  }
  const group=categoryKeys(category);
  if (group.length) search.set('category', `in.(${group.join(',')})`);

  const groups = [publicActiveFilter()];
  if (!STRUCTURED_CITY && canonicalCities.length) {
    const variants = canonicalCities.flatMap(c=>c==='Grand-Bassam'?['Grand-Bassam','Grand Bassam']:c==='Assinie'?['Assinie','Assinié']:[c]);
    groups.push(`or(${variants.flatMap(c=>[`and(is_location_secret.is.false,location_name.ilike.*${c}*)`,`and(is_location_secret.is.false,location_address.ilike.*${c}*)`]).join(',')})`);
  }
  if (q && q.trim()) {
    const safe = q.trim().replace(/[*,().]/g, '');
    if (safe) groups.push(`or(title.ilike.*${safe}*,description.ilike.*${safe}*,and(is_location_secret.is.false,location_name.ilike.*${safe}*))`);
  }

  if (price === 'free') search.set('min_price', 'eq.0');
  if (price === 'paid') search.set('min_price', 'gt.0');

  const temporalFilter=periodFilter(period);
  search.set('and',`(${[...groups,temporalFilter].filter(Boolean).join(',')})`);

  search.set('order', 'event_date.asc,event_time.asc,id.asc');

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const url = `${SUPABASE_URL}/rest/v1/events?${search.toString()}`;
  const res = await fetch(url, {
    signal: params.signal,
    headers: pgrstHeaders({ Range: `${from}-${to}`, Prefer: 'count=exact' }),
  });

  if (!res.ok) throw new Error(`La recherche des événements a échoué (HTTP ${res.status}).`);

  const contentRange = res.headers.get('Content-Range') ?? '';
  const total = Number(contentRange.split('/')[1] ?? 0) || 0;
  const raw = await res.json();
  const data: Event[] = Array.isArray(raw) ? (await addPublicVenues(raw)).map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})) : [];
  if (params.locatedOnly && (!/^\d+$/.test(contentRange.split('/')[1] ?? '') || !Array.isArray(raw) || raw.length !== Math.max(0,Math.min(pageSize,total-from)))) throw new Error('Pagination géographique incomplète.');
  const nextPage = to + 1 < total ? page + 1 : null;

  return { data, nextPage, total };
}

export async function getEventById(id: string): Promise<Event> {
  // PostgREST direct : event + organizer + ticket_types en un round-trip.
  // Lecture publique → on n'utilise QUE l'anon key (le user token peut être expiré → 401).
  const select = 'id,organizer_id,title,description,category,event_date,event_time,start_at,end_at,timezone,image_url,status,is_sold_out,min_price,views_count,created_at,organizer:organizers(id,name,description,logo_url,website),ticket_types(id,name,description,price,advantages,stock_total,stock_remaining,is_active)';
  const url = `${SUPABASE_URL}/rest/v1/events?id=eq.${id}&select=${encodeURIComponent(withCity(select))}`;

  const res = await fetch(url, {
    headers: {
      apikey: ANON_KEY,
      Authorization: `Bearer ${ANON_KEY}`,
      Accept: 'application/vnd.pgrst.object+json',
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw Object.assign(new Error(text || 'Event introuvable'), { status: res.status });
  }

  return transformEvent((await addPublicVenues([await res.json()]))[0]);
}

export async function getCategories(): Promise<EventCategory[]> {
  const { data } = await apiClient.get<EventCategory[]>(ENDPOINTS.eventCategories);
  return data;
}

export async function getNearbyCandidates(params: SearchEventsParams, signal?: AbortSignal): Promise<Event[]> {
  const rows = new Map<string,Event>();
  let page: number | null = 1;
  while (page !== null) {
    if (signal?.aborted) throw new Error('Recherche annulée');
    const result = await searchEvents({...params,locatedOnly:true,page,pageSize:100,signal});
    for (const event of result.data) rows.set(event.id,event);
    page = result.nextPage;
  }
  if (signal?.aborted) throw new Error('Recherche annulée');
  return [...rows.values()];
}

export async function getRecommendationCandidates(signal?: AbortSignal): Promise<Event[]> {
  const rows=new Map<string,Event>();
  let page:number|null=1;
  while(page!==null){
    if(signal?.aborted)throw new Error('Recherche annulée');
    const result=await searchEvents({page,pageSize:100,signal});
    for(const event of result.data)rows.set(event.id,event);
    page=result.nextPage;
  }
  if(signal?.aborted)throw new Error('Recherche annulée');
  return [...rows.values()];
}

// Keep private venue fields out of mixed PostgREST responses.
async function addPublicVenues(rows:any[]){
  const ids=rows.filter(r=>r.is_location_secret===false&&r.latitude===undefined&&/^[a-z0-9_-]+$/i.test(r.id)).map(r=>r.id);
  if(!ids.length)return rows;
  const params=new URLSearchParams({id:'in.('+ids.join(',')+')',status:'eq.published',is_location_secret:'eq.false',select:'id,is_location_secret,location_name,location_address,latitude,longitude'});
  try{
    const response=await fetch(SUPABASE_URL+'/rest/v1/events?'+params,{headers:pgrstHeaders()});
    if(!response.ok)return rows;
    const locations=new Map();
    for(const r of await response.json())if(r.is_location_secret===false){
      const {location_name,location_address,latitude,longitude}=r;
      locations.set(r.id,{location_name,location_address,latitude,longitude});
    }
    return rows.map(row=>row.is_location_secret===false?{...row,...locations.get(row.id)}:row);
  }catch{return rows}
}
