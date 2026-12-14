import { liveReport, statisticsCsv } from '@/lib/events/live-statistics'
import { getEventLifecycle } from '../../../../../../packages/event-time'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { loadLiveSales, loadCategories, loadControls } from '@/lib/events/command-center/live-sales'

type Params = { params: Promise<{ id: string }> }

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
const json = (body: unknown, { status = 200 } = {}) => NextResponse.json(body, { status, headers })
export async function GET(request: NextRequest, context: Params) {
  try {
    return await handle(request, context)
  } catch {
    return json({ error: 'Statistiques indisponibles.' }, { status: 503 })
  }
}
async function handle(request: NextRequest, { params }: Params) {
  const { id } = await params
  const q = request.nextUrl.searchParams,
    period = q.get('period') ?? 'all'
  if (
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ||
    (period !== '7d' && period !== '30d' && period !== 'all') ||
    (q.has('export') && q.get('export') !== 'csv') ||
    [...q.keys()].some((k) => !['period', 'export'].includes(k) || q.getAll(k).length !== 1)
  )
    return json({ error: 'Paramètres invalides.' }, { status: 400 })
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return json({ error: 'Non autorisé' }, { status: 401 })

  const { data: organizer, error: organizerError } = await supabase
    .from('organizers')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle()
  if (organizerError) return json({ error: 'Autorisation indisponible.' }, { status: 503 })
  if (!organizer) return json({ error: 'Accès refusé.' }, { status: 403 })
  const { data: event, error: eventError } = await supabase
    .from('events')
    .select('id,status,event_date,event_time,start_at,end_at,timezone')
    .eq('id', id)
    .eq('organizer_id', organizer.id)
    .maybeSingle()
  if (eventError) return json({ error: 'Événement indisponible.' }, { status: 503 })
  if (!event) return json({ error: 'Événement introuvable.' }, { status: 404 })

  const [sales, types, controls] = await Promise.all([
    loadLiveSales(supabase, id),
    loadCategories(supabase, id),
    loadControls(supabase, id),
  ])
  if (!sales || !types) return json({ error: 'Statistiques indisponibles.' }, { status: 503 })
  const closed =
    ['past', 'cancelled'].includes(event.status) ||
    getEventLifecycle(event, new Date().toISOString()) === 'past'
  const report = liveReport(sales, types, controls, closed)
  if (q.has('export'))
    return new NextResponse(statisticsCsv(report, period), {
      headers: {
        ...headers,
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="statistiques.csv"',
      },
    })
  const { capacity, available, fill, categories, mismatch } = report.inventory
  return json({
    tickets_sold: sales.sold,
    revenue: sales.gross,
    capacity,
    available,
    fill_percent: fill,
    scan_count: report.scans?.total ?? null,
    checkin_rate: null,
    ticket_types: categories,
    stock_mismatch: mismatch,
    summary: report.global,
    controls: report.scans,
    series: report.periods[period],
    generated: report.generated,
  })
}
