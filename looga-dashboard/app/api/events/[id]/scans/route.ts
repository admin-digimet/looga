import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

type Params = { params: Promise<{ id: string }> }

export async function GET(_request: NextRequest, { params }: Params) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })

  const {data:organizer,error:organizerError}=await supabase.from('organizers')
    .select('id').eq('user_id',user.id).maybeSingle()
  if(organizerError)return NextResponse.json({error:'Autorisation indisponible.'},{status:503})
  if(!organizer)return NextResponse.json({error:'Accès refusé.'},{status:403})
  const {data:event,error:eventError}=await supabase.from('events').select('id')
    .eq('id',id).eq('organizer_id',organizer.id).maybeSingle()
  if(eventError)return NextResponse.json({error:'Événement indisponible.'},{status:503})
  if(!event)return NextResponse.json({error:'Événement introuvable.'},{status:404})

  const { data: scans, error } = await supabase
    .from('ticket_scans')
    .select(`
      id,
      status,
      scanned_at,
      scanner_name,
      tickets (
        ticket_number,
        quantity,
        ticket_types ( name ),
        profiles:user_id ( name )
      )
    `)
    .eq('event_id', id)
    .order('scanned_at', { ascending: false })
    .limit(100)

  if (error) {
    console.error('[events:scans] error:', error)
    return NextResponse.json({ error: 'Impossible de charger les scans.' }, { status: 500 })
  }
  return NextResponse.json(scans ?? [])
}
