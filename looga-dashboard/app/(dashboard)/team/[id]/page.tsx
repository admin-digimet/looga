import { notFound } from 'next/navigation'
import Link from 'next/link'
import TopNav from '@/components/layout/TopNav'
import EventStatusBadge from '@/components/events/EventStatusBadge'
import { AccessError, detail, owner } from '@/lib/team-server'
import { getEventLifecycle } from '../../../../../packages/event-time'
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
  let staff
  try {
    staff = await detail(await owner(), id)
  } catch (error) {
    if (error instanceof AccessError && error.status !== 503) notFound()
    return (
      <>
        <TopNav title="Mon équipe" subtitle="Agent de contrôle" backHref="/team" />
        <div className="live-team lt-error" role="alert">
          Les données sont momentanément indisponibles. Réessaie plus tard.
        </div>
      </>
    )
  }
  const {
    total_scans: totalScans,
    valid_scans: validScans,
    already_used: alreadyUsed,
    invalid_scans: invalidScans,
    last_scan_at: lastScanAt,
    assignments,
  } = staff

  const initials = staff.name
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <>
      <TopNav title={staff.name} subtitle="Agent de contrôle" backHref="/team" />
      <section className="live-team" aria-label="Fiche agent">
        <div className="lt-hero">
          <div className="lt-person">
            <span className="lt-avatar" aria-hidden="true">
              {initials}
            </span>
            <div>
              <span>MON ÉQUIPE · AGENT DE CONTRÔLE</span>
              <h2>{staff.name}</h2>
              <p>
                Créé le {formatDate(staff.created_at)}
                {lastScanAt && (
                  <>
                    {' '}
                    · Dernier scan {formatDate(lastScanAt)} à {formatTime(lastScanAt)}
                  </>
                )}
              </p>
            </div>
          </div>
          <span className={`lt-status ${staff.is_active ? 'lt-active' : ''}`}>
            {staff.is_active ? 'Actif' : 'Inactif'}
          </span>
        </div>
        <section className="lt-card lt-list lt-access" aria-labelledby="lt-access-title">
          <h3 id="lt-access-title">Rôles et accès</h3>
          <p>
            <strong>Agent de contrôle</strong> · Permissions prédéfinies
          </p>
          <p>
            {!staff.is_active
              ? 'Compte inactif. Accès non autorisé.'
              : !staff.eligible
                ? 'Profil ou organisation non éligible.'
                : assignments.length
                  ? 'Compte éligible. L’accès effectif dépend des contrôles de Looga Scan.'
                  : 'Aucun événement affecté. Aucun contrôle autorisé.'}
          </p>
          <div className="lt-rights">
            <div>
              <strong>Sur les événements affectés</strong>
              <p>
                Utiliser Looga Scan, consulter les billets nécessaires, les valider et lire le journal
                autorisé.
              </p>
            </div>
            <div>
              <strong>Accès interdits</strong>
              <p>
                Administrer Organizer, gérer les événements, l’équipe, les invitations ou les affectations,
                exporter les participants, consulter les statistiques commerciales ou le portefeuille,
                demander un reversement ou modifier les paramètres.
              </p>
            </div>
          </div>
          <p className="lt-muted">
            Une session existante ou un appareil hors ligne peut conserver des données. La révocation
            immédiate n’est pas garantie.
          </p>
        </section>
        <p className="lt-muted">
          Contrôles attribués au profil sur les événements de cette organisation. Les contrôles sans
          correspondance fiable sont exclus.
        </p>
        <div className="lt-kpis lt-detail-kpis">
          {(
            [
              ['Total scans', totalScans, ''],
              ['Valides', validScans, 'lt-valid'],
              ['Déjà utilisés', alreadyUsed, 'lt-duplicate'],
              ['Invalides', invalidScans, 'lt-invalid'],
            ] as const
          ).map(([label, value, color]) => (
            <div className="lt-card lt-kpi" key={label}>
              <span>{label}</span>
              <strong className={color}>{value}</strong>
              <small>Historique disponible</small>
            </div>
          ))}
        </div>
        <section className="lt-card lt-list">
          <div className="lt-between">
            <div>
              <h3>Événements assignés ({assignments?.length ?? 0})</h3>
              <p className="lt-muted">Affectations enregistrées pour cet agent</p>
            </div>
          </div>
          {!assignments || assignments.length === 0 ? (
            <div className="lt-empty">Aucun événement assigné</div>
          ) : (
            <div className="lt-agents">
              {assignments.map((a) => {
                const rawEv = a.events as unknown
                const ev = (Array.isArray(rawEv) ? rawEv[0] : rawEv) as {
                  id: string
                  title: string
                  event_date: string
                  status: string
                  start_at: string | null
                  end_at: string | null
                  timezone: string | null
                  event_time: string | null
                } | null
                if (!ev) return null
                const state =
                  ev.status === 'published' ? getEventLifecycle(ev, new Date().toISOString()) : ev.status
                const access = !staff.eligible
                  ? 'Accès non autorisé'
                  : state === 'unknown'
                    ? 'Dates à vérifier'
                    : ['upcoming', 'live'].includes(state)
                      ? 'Affectation enregistrée · accès à confirmer dans Scan'
                      : 'Contrôle non autorisé'
                return (
                  <Link key={a.event_id} href={`/events/${ev.id}`} className="lt-event">
                    <div>
                      <strong>{ev.title}</strong>
                      <small>{formatDate(ev.event_date)}</small>
                      <small>{access}</small>
                    </div>
                    <div className="lt-actions">
                      <EventStatusBadge status={ev.status as 'draft' | 'published' | 'cancelled' | 'past'} />
                      <span className="lt-link">Voir l’événement ›</span>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>
      </section>
    </>
  )
}
