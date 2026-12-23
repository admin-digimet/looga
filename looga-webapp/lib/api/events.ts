import { parseCoordinates } from '../../../packages/event-ui/coordinates';
import { normalizeCity, splitExistingLocation } from '../../../packages/event-ui/city-catalog';
import { categoryKeys, searchCategoryKeys } from '../../../packages/event-ui/category-catalog';
import { getEventPeriodBounds, getLegacyEventFields, publicActiveFilter, eventHasEnded, localParts } from '../../../packages/event-time';
import { apiClient } from '@/lib/api/client';
import { ENDPOINTS, SUPABASE_URL, SUPABASE_ANON_KEY } from '@/lib/constants';
import type { Event, EventCategory, PaginatedEvents } from '@/types';
import { fetchEventRows, hydrateEventStudios } from '@/lib/api/event-studio';
import { hydrateTicketOffers, type PublicOffer } from '@/lib/api/ticket-offers';
import { canBuyOffer } from '../../../packages/event-ticketing';

const STRUCTURED_CITY = process.env.NEXT_PUBLIC_LOOGA_STRUCTURED_CITY !== 'false';
const withCity = (select: string) => `is_location_secret,city,studio_content,${select}`;

interface GetEventsParams {
  page?: number;
  category?: EventCategory;
  search?: string;
  city?: string;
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
    active: raw.is_active ?? true,
  };
}

function eventDays(start:string|null,end:string|null,zone:string):string[] {
  if(!start||!end)return []
  const a=localParts(Date.parse(start),zone),b=localParts(Date.parse(end),zone)
  if(!a||!b)return []
  const days:string[]=[]
  for(let ms=Date.parse(a.date+'T00:00:00Z'),last=Date.parse(b.date+'T00:00:00Z');ms<=last&&days.length<366;ms+=86400000)
    days.push(new Date(ms).toISOString().slice(0,10))
  return days
}
function transformOffer(o: PublicOffer,days:string[],timezone:string) {
  const available=canBuyOffer(o)
  return {id:o.id,name:o.name,description:o.description??undefined,price:o.price,advantages:o.advantages??undefined,
    stock:available?o.maxPerOrder:0,soldOut:o.state==='sold',active:true,style:o.config.style,
    benefits:o.config.benefits,conditions:o.config.conditions,saleStart:o.config.saleStart??undefined,
    saleEnd:o.config.saleEnd??undefined,accessDays:o.days??(o.config.access==='full'?days:o.config.days),accessMode:o.config.entry==='multiple'?'multi' as const:'single' as const,
    accessType:o.config.access,state:o.state,maxPerOrder:o.maxPerOrder,orderLimit:o.orderLimit,managed:o.managed,timezone}
}
async function hydratePublicEvents(rows:any[],full=false) {
  return hydrateTicketOffers(await hydrateEventStudios(rows,full))
}

function transformEvent(raw: any): Event {
  const rawOrganizer = raw.organizer ?? null;
  const offers:PublicOffer[]|undefined=raw.__ticketOffers
  const available=offers?.filter(canBuyOffer)
  return {
    id: raw.id,
    name: raw.title ?? raw.name ?? '',
    description: raw.description ?? '',
    category: raw.category ?? 'tout',
    startAt: raw.start_at ?? raw.startAt ?? null,
    endAt: raw.end_at ?? raw.endAt ?? null,
    timezone: raw.timezone ?? null,
    nextOccurrence: raw.__nextOccurrence??null,
    date: (raw.start_at ? getLegacyEventFields(raw.start_at,raw.timezone??undefined)?.event_date : null) ?? raw.event_date ?? raw.date ?? '',
    time: (raw.start_at ? getLegacyEventFields(raw.start_at,raw.timezone??undefined)?.event_time : null) ?? raw.event_time ?? raw.time ?? '',
    secretLocation: raw.is_location_secret === true,
    location: raw.is_location_secret ? ['Lieu secret',normalizeCity(raw.city)].filter(Boolean).join(' · ') : raw.location_name ?? raw.location ?? '',
    ...((!raw.is_location_secret ? parseCoordinates(raw.latitude, raw.longitude) : null) ?? {latitude:null, longitude:null}),
    city: normalizeCity(raw.city) || (!raw.is_location_secret && splitExistingLocation(typeof raw.location_address === 'string' ? raw.location_address : '').city) || null,
    image: raw.__studio?.coverUrl || raw.image_url || raw.image || '',
    gallery: raw.__studio?.gallery,
    artists: raw.__studio?.artists,
    program: raw.__studio?.program,
    schedule: raw.__studio?.schedule,
    organizerName: rawOrganizer?.name ?? raw.organizer_name ?? raw.organizerName ?? '',
    organizer: rawOrganizer
      ? {
          id: rawOrganizer.id,
          name: rawOrganizer.name ?? '',
          description: rawOrganizer.description ?? null,
          logo_url: rawOrganizer.logo_url ?? null,
          website: rawOrganizer.website ?? null,
        }
      : null,
    ticketTypes: offers ? offers.map(o=>transformOffer(o,eventDays(raw.start_at,raw.end_at,raw.timezone??'Africa/Abidjan'),raw.timezone??'Africa/Abidjan')) : (raw.ticket_types ?? raw.ticketTypes ?? []).map(transformTicketType),
    isSoldOut: offers ? offers.length>0 && offers.every(o=>o.state==='sold') : Boolean((raw.is_sold_out ?? raw.isSoldOut) || (raw.ticket_types?.length && raw.ticket_types.every((t: {is_active?:boolean;stock_remaining?:number})=>t.is_active===false||t.stock_remaining===0))),
    minPrice: available ? (available.length?Math.min(...available.map(o=>o.price)):0) : raw.min_price ?? raw.minPrice ?? 0,
    createdAt: raw.created_at ?? raw.createdAt ?? '',
    viewsCount: typeof raw.views_count === 'number' && Number.isFinite(raw.views_count) && raw.views_count >= 0 ? raw.views_count : null,
    // Ces champs ne s'affichent que si l'API les transmet réellement.
    publishedAt: raw.published_at ?? raw.publishedAt ?? undefined,
    status: raw.status ?? undefined,
    rescheduledDate: raw.rescheduled_date ?? raw.rescheduledDate ?? undefined,
    isSponsored: raw.is_sponsored ?? raw.isSponsored ?? false,
    pricePublished: available ? available.length>0 : raw.price_published ?? raw.pricePublished ?? (raw.min_price != null || raw.minPrice != null || (raw.ticket_types ?? raw.ticketTypes ?? []).length > 0),
    locationUrl: raw.is_location_secret ? '' : raw.location_url ?? raw.locationUrl ?? '',
  };
}

export async function getEvents(params: GetEventsParams = {}): Promise<PaginatedEvents> {
  if (params.city && STRUCTURED_CITY) return searchEvents({cities:[params.city],categories:categoryKeys(params.category),q:params.search,page:params.page});
  const { data } = await apiClient.get<any>(ENDPOINTS.events, { params });
  const raw = Array.isArray(data) ? data : (data.data ?? []);
  return {
    data: (await hydratePublicEvents(raw)).map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})),
    nextPage: data.nextPage ?? data.next_page ?? null,
    total: data.total ?? raw.length,
  };
}

export async function getSimilarEvents(params: {
  category?: string;
  excludeId: string;
  limit?: number;
}): Promise<Event[]> {
  const { category, excludeId, limit = 4 } = params;
  const select =
    'id,organizer_id,title,description,category,event_date,event_time,start_at,end_at,timezone,location_name,location_address,latitude,longitude,image_url,status,is_sold_out,min_price,views_count,created_at,organizer:organizers!inner(id,name,description,logo_url,website),ticket_types(id,name,price,stock_remaining,is_active)';

  let url = `${SUPABASE_URL}/rest/v1/events?status=eq.published&organizer.is_suspended=eq.false&id=neq.${excludeId}&select=${encodeURIComponent(withCity(select))}&order=event_date.asc&limit=${limit}&and=${encodeURIComponent('('+publicActiveFilter()+')')}`;
  const group=categoryKeys(category);
  if (group.length) url += `&category=in.(${group.join(',')})`;

  const res = await fetchEventRows(url, {
    cache: 'no-store',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Le chargement des événements similaires a échoué (HTTP ${res.status}).`);
  }
  const raw = await res.json();
  return Array.isArray(raw) ? (await hydratePublicEvents(raw)).map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})) : [];
}

export type PricePreset = 'all' | 'free' | 'paid';
export type PeriodPreset = 'all' | 'today' | 'tonight' | 'weekend' | 'week' | 'month';
export type SortPreset = 'date_asc' | 'date_desc' | 'price_asc' | 'price_desc';

export interface SearchEventsParams {
  q?: string;
  cities?: string[];
  categories?: EventCategory[];
  price?: PricePreset;
  period?: PeriodPreset;
  sort?: SortPreset;
  page?: number;
  pageSize?: number;
  locatedOnly?: boolean;
  signal?: AbortSignal;
}

// Les dates d'événement sont interprétées dans le fuseau d'Abidjan (UTC+0).
// Les méthodes UTC évitent les décalages liés au fuseau du navigateur.
// Use Abidjan market time for both clients, with a legacy fallback until cutover.
function periodFilter(preset: PeriodPreset | undefined): string | null {
  const range=getEventPeriodBounds(preset??'all',new Date().toISOString());
  if(!range?.gte||!range.lt)return null;
  const g=range.gte,l=range.lt,gd=g.slice(0,10),gt=g.slice(11,19),ld=l.slice(0,10),lt=l.slice(11,19);
  return `or(and(start_at.gte.${g},start_at.lt.${l}),and(start_at.is.null,or(event_date.gt.${gd},and(event_date.eq.${gd},event_time.gte.${gt})),or(event_date.lt.${ld},and(event_date.eq.${ld},event_time.lt.${lt}))))`;
}

export async function searchEvents(params: SearchEventsParams): Promise<PaginatedEvents> {
  const { q, cities, categories, price, period, sort = 'date_asc', page = 1, pageSize = 18 } = params;

  const select =
    'id,organizer_id,title,description,category,event_date,event_time,start_at,end_at,timezone,location_name,location_address,latitude,longitude,image_url,status,is_sold_out,min_price,views_count,created_at,organizer:organizers!inner(id,name,description,logo_url,website),ticket_types(id,name,price,stock_remaining,is_active)';

  const search = new URLSearchParams();
  search.set('organizer.is_suspended','eq.false');
  search.set('status', 'eq.published');
  search.set('select', withCity(select));
  if (params.locatedOnly) { search.set('is_location_secret','eq.false'); search.set('latitude','not.is.null'); search.set('longitude','not.is.null'); }

  if (categories && categories.length > 0) {
    const list = [...new Set(categories.flatMap(categoryKeys))].map((c) => `"${c}"`).join(',');
    if (!list) return { data: [], nextPage: null, total: 0 };
    search.set('category', `in.(${list})`);
  }

  // Combine city and keyword as AND of two OR groups, never as a single OR.
  // This preserves independent filtering when both criteria are present.
  const cityVariants: Record<string, string[]> = {
    'Abidjan': ['Abidjan'],
    'Grand-Bassam': ['Grand-Bassam', 'Grand Bassam'],
    'Assinie': ['Assinie', 'Assinié'],
  };
  const canonicalCities = [...new Set((cities ?? []).map(normalizeCity).filter(Boolean))];
  if (cities?.length && !canonicalCities.length) return { data: [], nextPage: null, total: 0 };
  if (STRUCTURED_CITY && canonicalCities.length) search.set('city', `in.(${canonicalCities.join(',')})`);
  const selectedCities = STRUCTURED_CITY ? [] : canonicalCities.flatMap((city) => cityVariants[city] ?? []);
  const safePattern = (value: string) => value.trim().replace(/[*,().]/g, '');
  const cityTerms = selectedCities
    .map(safePattern)
    .filter(Boolean)
    .flatMap((city) => [`location_name.ilike.*${city}*`,`location_address.ilike.*${city}*`]);
  if (selectedCities.length) cityTerms.push(...canonicalCities.map(city=>`city.eq.${city}`));
  const keyword = q ? safePattern(q) : '';
  const keywordTerms = keyword ? [
    `title.ilike.*${keyword}*`,
    `description.ilike.*${keyword}*`,
    `location_name.ilike.*${keyword}*`,
  ] : [];

  const matched = searchCategoryKeys(keyword)
  if (matched.length) keywordTerms.push('category.in.(' + matched.join(',') + ')')
  const andGroups: string[] = [publicActiveFilter()];
  if (cityTerms.length && keywordTerms.length) {
    andGroups.push(`or(${cityTerms.join(',')})`, `or(${keywordTerms.join(',')})`);
  } else if (cityTerms.length || keywordTerms.length) {
    search.set('or', `(${(cityTerms.length ? cityTerms : keywordTerms).join(',')})`);
  }

  if (price === 'free') search.set('org10_min_price', 'eq.0');
  if (price === 'paid') search.set('org10_min_price', 'gt.0');

  const temporalFilter=periodFilter(period);
  if(temporalFilter) andGroups.push(temporalFilter);
  if (andGroups.length) search.set('and', `(${andGroups.join(',')})`);

  // Trier aussi par heure, puis par identifiant pour stabiliser la pagination.
  const order =
    sort === 'date_desc' ? 'event_date.desc,event_time.desc,id.desc'
    : sort === 'price_asc' ? 'org10_min_price.asc.nullslast,event_date.asc,event_time.asc,id.asc'
    : sort === 'price_desc' ? 'org10_min_price.desc.nullslast,event_date.asc,event_time.asc,id.asc'
    : 'event_date.asc,event_time.asc,id.asc';
  search.set('order', order);

  // Range header pour pagination + total count
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const url = `${SUPABASE_URL}/rest/v1/events?${search.toString()}`;

  const request:RequestInit = {
    cache: 'no-store',
    signal: params.signal,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Range: `${from}-${to}`,
      Prefer: 'count=exact',
    },
  };
  let res = await fetchEventRows(url,request);
  if(!res.ok && search.toString().includes('org10_min_price')) {
    const error=await res.clone().json().catch(()=>null)
    if(error && ['42703','PGRST204','PGRST202'].includes(error.code) && String(error.message).includes('org10_min_price')) {
      const legacy=new URL(url)
      const filter=legacy.searchParams.get('org10_min_price')
      legacy.searchParams.delete('org10_min_price')
      if(filter)legacy.searchParams.set('min_price',filter)
      const ordering=legacy.searchParams.get('order')
      if(ordering)legacy.searchParams.set('order',ordering.replace('org10_min_price','min_price').replace('.nullslast',''))
      res=await fetchEventRows(legacy.toString(),request)
    }
  }

  if (!res.ok) {
    throw new Error(`La recherche des événements a échoué (HTTP ${res.status}).`);
  }

  const contentRange = res.headers.get('Content-Range') ?? '';
  const total = Number(contentRange.split('/')[1] ?? 0) || 0;
  const raw = await res.json();
  const data: Event[] = Array.isArray(raw) ? (await hydratePublicEvents(raw)).map(transformEvent).filter((e:Event)=>!eventHasEnded({end_at:e.endAt})) : [];
  if (params.locatedOnly && (!/^\d+$/.test(contentRange.split('/')[1] ?? '') || (total > from && (!Array.isArray(raw) || raw.length < Math.min(pageSize,total-from))))) throw new Error('Pagination géographique incomplète.');
  const nextPage = to + 1 < total ? page + 1 : null;

  return { data, nextPage, total };
}

export async function getEventById(id: string): Promise<Event> {
  // PostgREST direct : event + organizer + ticket_types en un round-trip.
  // Lecture publique → on n'utilise QUE l'anon key (le user token peut être expiré → 401).
  const select = 'id,organizer_id,title,description,category,event_date,event_time,start_at,end_at,timezone,location_name,location_address,location_url,latitude,longitude,image_url,status,is_sold_out,min_price,views_count,created_at,organizer:organizers!inner(id,name,description,logo_url,website),ticket_types(id,name,description,price,advantages,stock_total,stock_remaining,is_active)';
  const url = `${SUPABASE_URL}/rest/v1/events?status=eq.published&organizer.is_suspended=eq.false&id=eq.${id}&select=${encodeURIComponent(withCity(select))}`;

  const res = await fetchEventRows(url, {
    cache: 'no-store',
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      Accept: 'application/vnd.pgrst.object+json',
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw Object.assign(new Error(text || 'Event introuvable'), { status: res.status });
  }

  const [row]=await hydratePublicEvents([await res.json()],true);
  return transformEvent(row);
}

export async function getNearbyCandidates(params: SearchEventsParams, signal?: AbortSignal): Promise<Event[]> {
  const rows = new Map<string,Event>();
  let page: number | null = 1;
  while (page !== null) {
    if (signal?.aborted) throw new DOMException('Recherche annulée','AbortError');
    const result = await searchEvents({...params,sort:'date_asc',locatedOnly:true,page,pageSize:100,signal});
    for (const event of result.data) if (!event.secretLocation) rows.set(event.id,event);
    page = result.nextPage;
  }
  if (signal?.aborted) throw new DOMException('Recherche annulée','AbortError');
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
