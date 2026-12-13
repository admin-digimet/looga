import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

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
  const tickets: {quantity:number;total_price:number;ticket_type_id:string}[] = []
  for (let from=0;;from+=1000) {
    const {data,error}=await supabase.from('tickets')
      .select('quantity,total_price,ticket_type_id').eq('event_id',id)
      .in('status',['valid','used']).order('id').range(from,from+999)
    if(error) return NextResponse.json({error:'Ventes momentanément indisponibles.'},{status:503})
    tickets.push(...(data??[]))
    if(!data||data.length<1000)break
  }

  const ticketsSold = tickets.reduce((sum, t) => sum + t.quantity, 0)
  const revenue = tickets.reduce((sum, t) => sum + t.total_price, 0)

  // Agrégation par type de billet : nb vendus + montant
  const soldByType = new Map<string, { sold: number; revenue: number }>()
  for (const t of tickets ?? []) {
    const agg = soldByType.get(t.ticket_type_id) ?? { sold: 0, revenue: 0 }
    agg.sold += t.quantity
    agg.revenue += t.total_price
    soldByType.set(t.ticket_type_id, agg)
  }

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
    const agg = soldByType.get(tt.id) ?? { sold: 0, revenue: 0 }
    return { ...tt, sold: agg.sold, revenue: agg.revenue }
  })

  return NextResponse.json({
    tickets_sold: ticketsSold,
    revenue,
    scan_count: scanError ? null : scanCount,
    checkin_rate: checkinRate,
    ticket_types: ticketTypesWithSales,
  })
}
