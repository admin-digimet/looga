export const DEFAULT_TIMEZONE = 'Africa/Abidjan';
export interface EventTemporalData { start_at?: string | null; end_at?: string | null; timezone?: string | null; event_date?: string | null; event_time?: string | null; status?: string | null }
export type Lifecycle = 'draft' | 'cancelled' | 'upcoming' | 'live' | 'past' | 'unknown';
export type Period = 'all' | 'today' | 'tonight' | 'weekend' | 'week' | 'month';
export interface PeriodBounds { gte?: string; lt?: string }
