import { supabase } from '@/lib/supabase/client'
import type { Attendee, ScanRecord, ScanResult } from '@/types/scan'
import type { OfflineScanRecord } from '@/lib/offline/queue'

export const scanApi = {
  verify: async (qrCode: string, eventId: string, scannerName?: string): Promise<ScanResult> => {
    const { data: { user },error: authError } = await supabase.auth.getUser()
    if (authError || !user) throw new Error('Non authentifié')
    const { data,error } = await supabase.rpc('validate_ticket_scan', {
      p_qr_code:qrCode,p_event_id:eventId,p_staff_id:user.id,p_scanner_name:scannerName ?? 'Scanner',
    })
    if(error) throw new Error(error.code==='42501'?'Accès événement interdit':'Validation du billet indisponible')
    if(!data || !['valid','already_used','invalid'].includes(data.status)) throw new Error('Réponse de scan invalide')
    return {status:data.status,ticketId:data.ticket_id,ticketNumber:data.ticket_number,attendeeName:data.attendee_name,ticketType:data.ticket_type,firstScanAt:data.first_scan_at,firstScannerName:data.first_scanner}
  },

  verifyById: async (ticketId: string, eventId: string): Promise<ScanResult> => {
    const { data: ticket } = await supabase
      .from('tickets')
      .select('qr_code')
      .eq('id', ticketId)
      .single()

    if (!ticket) return { status: 'invalid' }
    return scanApi.verify((ticket as any).qr_code, eventId)
  },

  getHistory: async (eventId: string): Promise<ScanRecord[]> => {
    const { data, error } = await supabase
      .from('ticket_scans')
      .select(`
        id, status, scanned_at,
        tickets ( id, ticket_number, ticket_types(name), profiles:user_id(name) )
      `)
      .eq('event_id', eventId)
      .order('scanned_at', { ascending: false })
      .limit(200)

    if (error) throw error

    return (data ?? []).map((raw: any): ScanRecord => ({
      id: raw.id,
      ticketId: raw.tickets?.id ?? '',
      attendeeName: raw.tickets?.profiles?.name ?? '',
      ticketType: raw.tickets?.ticket_types?.name ?? '',
      status: raw.status,
      scannedAt: raw.scanned_at,
    }))
  },

  getAttendees: async (eventId: string, search?: string): Promise<Attendee[]> => {
    let query = supabase
      .from('tickets')
      .select('id, ticket_number, status, ticket_types(name), profiles:user_id(id, name)')
      .eq('event_id', eventId)
      .in('status', ['valid', 'used'])

    if (search) {
      query = query.ilike('profiles.name', `%${search}%`)
    }

    const { data, error } = await query.limit(100)
    if (error) throw error

    return (data ?? []).map((raw: any): Attendee => ({
      id: raw.id,
      ticketId: raw.id,
      name: raw.profiles?.name ?? '',
      email: '',
      ticketType: raw.ticket_types?.name ?? '',
      status: raw.status === 'used' ? 'checked_in' : 'pending',
    }))
  },

  syncOffline: async (scans: OfflineScanRecord[]): Promise<void> => {
    if (!scans.length) return
    // The server validates each QR again; never trust a local validity flag.
    // Failed requests throw so the persistent queue is retained for retry.
    for(const scan of [...scans].sort((a,b)=>Date.parse(a.scannedAt)-Date.parse(b.scannedAt))){
      await scanApi.verify(scan.qrValue,scan.eventId,scan.scannerName)
    }
  },
}
