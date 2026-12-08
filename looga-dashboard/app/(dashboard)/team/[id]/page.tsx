import { notFound } from 'next/navigation'
import Link from 'next/link'
import TopNav from '@/components/layout/TopNav'
import EventStatusBadge from '@/components/events/EventStatusBadge'
import { createClient } from '@/lib/supabase/server'
import '../team-live.css'

type Params = { params: Promise<{ id: string }> }

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
}

function formatTime(d: string) {
  return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

export default async function ScannerDetailPage({ params }: Params) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) notFound()
  const { data: organizer, error: organizerError } = await supabase
    .from('organizers').select('id').eq('user_id', user.id).single()
  if (organizerError || !organizer) notFound()

  const { data: staff } = await supabase
    .from('staff_accounts')
    .select('id, name, is_active, created_at')
    .eq('id', id)
    .eq('organizer_id', organizer.id)
    .single()

  if (!staff) notFound()

  const { data: scans, error: scansError } = await supabase
    .from('ticket_scans')
    .select('status, scanned_at')
    .eq('staff_id', id)
    .order('scanned_at', { ascending: false })

  const totalScans = scans?.length ?? 0
  const validScans = scans?.filter((s) => s.status === 'valid').length ?? 0
  const alreadyUsed = scans?.filter((s) => s.status === 'already_used').length ?? 0
  const invalidScans = scans?.filter((s) => s.status === 'invalid').length ?? 0
  const lastScanAt = scans?.[0]?.scanned_at ?? null

  const { data: assignments, error: assignmentsError } = await supabase
    .from('event_staff_assignments')
    .select('event_id, assigned_at, events(id, title, event_date, status)')
    .eq('staff_id', id)
    .order('assigned_at', { ascending: false })

  if (scansError || assignmentsError) {
    return (
      <>
        <TopNav title={staff.name} subtitle="Agent de contrôle" backHref="/team" />
        <div className="live-team lt-error" role="alert">Les données sont momentanément indisponibles. Réessaie plus tard.</div>
      </>
    )
  }

  const initials = staff.name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2)


  return (
    <>
      <TopNav title={staff.name} subtitle="Agent de contrôle" backHref="/team" />
      <section className="live-team" aria-label="Fiche agent">
        <div className="lt-hero">
          <div className="lt-person"><span className="lt-avatar" aria-hidden="true">{initials}</span><div><span>MON ÉQUIPE · AGENT DE CONTRÔLE</span><h2>{staff.name}</h2><p>Créé le {formatDate(staff.created_at)}{lastScanAt && <> · Dernier scan {formatDate(lastScanAt)} à {formatTime(lastScanAt)}</>}</p></div></div>
          <span className={`lt-status ${staff.is_active?'lt-active':''}`}>{staff.is_active?'Actif':'Inactif'}</span>
        </div>
        <div className="lt-kpis lt-detail-kpis">
          {([['Total scans',totalScans,''],['Valides',validScans,'lt-valid'],['Déjà utilisés',alreadyUsed,'lt-duplicate'],['Invalides',invalidScans,'lt-invalid']] as const).map(([label,value,color])=><div className="lt-card lt-kpi" key={label}><span>{label}</span><strong className={color}>{value}</strong><small>Historique disponible</small></div>)}
        </div>
        <section className="lt-card lt-list">
          <div className="lt-between"><div><h3>Événements assignés ({assignments?.length ?? 0})</h3><p className="lt-muted">Affectations enregistrées pour cet agent</p></div></div>
          {!assignments || assignments.length===0 ? <div className="lt-empty">Aucun événement assigné</div> : <div className="lt-agents">{assignments.map(a=>{
            const rawEv=a.events as unknown
            const ev=(Array.isArray(rawEv)?rawEv[0]:rawEv) as {id:string;title:string;event_date:string;status:string}|null
            if(!ev)return null
            return <Link key={a.event_id} href={`/events/${ev.id}`} className="lt-event"><div><strong>{ev.title}</strong><small>{formatDate(ev.event_date)}</small></div><div className="lt-actions"><EventStatusBadge status={ev.status as 'draft'|'published'|'cancelled'|'past'}/><span className="lt-link">Voir l’événement ›</span></div></Link>
          })}</div>}
        </section>
      </section>
    </>
  )
}
