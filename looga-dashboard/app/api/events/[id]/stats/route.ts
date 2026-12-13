import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { loadLiveSales } from '@/lib/events/command-center/live-sales'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const { data: organizer, error: organizerError } = await supabase.from('organizers')
    .select('id').eq('user_id', user.id).maybeSingle()
  if (organizerError) return NextResponse.json({ error: 'Autorisation indisponible.' }, { status: 503 })
  if (!organizer) return NextResponse.json({ error: 'Accès refusé.' }, { status: 403 })
  const { data: event, error: eventError } = await supabase.from('events')
    .select('id').eq('id', id).eq('organizer_id', organizer.id).maybeSingle()
  if (eventError) return NextResponse.json({ error: 'Événement indisponible.' }, { status: 503 })
  if (!event) return NextResponse.json({ error: 'Événement introuvable.' }, { status: 404 })

  // Billets vendus + revenus (base = valeur faciale, hors frais user 2%)
  const sales=await loadLiveSales(supabase,id)
  if(!sales)return NextResponse.json({error:'Ventes momentanément indisponibles.'},{status:503})

  // Scans totaux
  const { count: scanCount, error: scanError } = await supabase
    .from('ticket_scans')
    .select('*', { count: 'exact', head: true })
    .eq('event_id', id)

  // Check-in rate
  const checkinRate = null

  // Stock par type de billet
  const { data: ticketTypes, error: ticketTypesError } = await supabase
    .from('ticket_types')
    .select('id, name, price, stock_total, stock_remaining')
    .eq('event_id', id)

  if(ticketTypesError||ticketTypes===null)
    return NextResponse.json({error:'Catégories momentanément indisponibles.'},{status:503})
  const ticketTypesWithSales = ticketTypes.map((tt) => {
    const agg = sales.byType.get(tt.id) ?? { sold: 0, gross: 0 }
    return { ...tt, sold: agg.sold, revenue: agg.gross,
      fill_percent:tt.stock_total>0?Math.min(100,Math.round(agg.sold/tt.stock_total*100)):null }
  })

  return NextResponse.json({
    tickets_sold: sales.sold,
    revenue: sales.gross,
    capacity:ticketTypes.reduce((s,t)=>s+t.stock_total,0),
    available:ticketTypes.reduce((s,t)=>s+t.stock_remaining,0),
    fill_percent:ticketTypes.reduce((s,t)=>s+t.stock_total,0)>0?Math.min(100,Math.round(sales.sold/ticketTypes.reduce((s,t)=>s+t.stock_total,0)*100)):null,
    scan_count: scanError ? null : scanCount,
    checkin_rate: checkinRate,
    ticket_types: ticketTypesWithSales,
  })
}
