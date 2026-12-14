'use client'
import { useState } from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import type { StatsPeriod } from '@/lib/events/statistics-model'
import { dates, definitions, type Report } from '@/lib/events/live-statistics'

const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact' })
const value = (n: number | null, unit = '') => (n === null ? 'Indisponible' : fmt.format(n) + unit)
const money = (n: number | null) => value(n, ' FCFA')
const pct = (n: number | null) => value(n, ' %')
const labels: Record<StatsPeriod, string> = { '7d': '7 jours', '30d': '30 jours', all: 'Tout' }

function Metrics({ items }: { items: Record<string, string | number> }) {
  return (
    <dl className="lc-grid">
      {Object.entries(items).map(([key, v]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

function Graph({
  title,
  data,
  series,
  area = false,
  hour = false,
}: {
  title: string
  data: object[]
  series: Record<string, string>
  area?: boolean
  hour?: boolean
}) {
  const axes = (
    <>
      <CartesianGrid strokeDasharray="3 3" vertical={false} />
      <XAxis
        dataKey={hour ? 'hour' : 'day'}
        tickFormatter={(v) => (hour ? v : v.slice(8, 10) + '/' + v.slice(5, 7))}
        minTickGap={24}
      />
      <YAxis allowDecimals={false} width={52} tickFormatter={(v) => compact.format(v)} />
      <Tooltip formatter={(v) => (area ? money(Number(v)) : value(Number(v)))} />
      <Legend />
    </>
  )
  return (
    <section className="lc-plot" aria-label={title}>
      <h4>{title}</h4>
      <ResponsiveContainer width="100%" height={235} minWidth={0}>
        {area ? (
          <AreaChart data={data}>
            {axes}
            {Object.entries(series).map(([key, name], i) => (
              <Area
                key={key}
                isAnimationActive={false}
                type="linear"
                dataKey={key}
                name={name}
                stroke={i ? '#16836D' : '#FF5C1A'}
                fill={i ? '#16836D' : '#FF5C1A'}
                fillOpacity={0.13}
              />
            ))}
          </AreaChart>
        ) : (
          <BarChart data={data}>
            {axes}
            {Object.entries(series).map(([key, name], i) => (
              <Bar
                key={key}
                isAnimationActive={false}
                dataKey={key}
                name={name}
                fill={i ? '#16836D' : '#FF5C1A'}
              />
            ))}
          </BarChart>
        )}
      </ResponsiveContainer>
    </section>
  )
}

export default function LiveStatistics({
  report,
  eventId,
  closed,
  cancelled,
}: {
  report: Report
  eventId: string
  closed: boolean
  cancelled: boolean
}) {
  const [period, setPeriod] = useState<StatsPeriod>('all')
  const [download, setDownload] = useState<'idle' | 'loading' | 'error'>('idle')
  const { global: g, scans: s, inventory: i } = report,
    p = report.periods[period]
  async function exportCsv() {
    setDownload('loading')
    try {
      const res = await fetch(
        '/api/events/' + encodeURIComponent(eventId) + '/stats?export=csv&period=' + period,
        { cache: 'no-store' },
      )
      if (!res.ok || !res.headers.get('content-type')?.startsWith('text/csv')) throw Error()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(await res.blob())
      a.download = 'statistiques.csv'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
      setDownload('idle')
    } catch {
      setDownload('error')
    }
  }
  return (
    <div className="lc-stack lc-stats">
      <section className="lc-card">
        <h3>{closed ? 'Bilan global · consultation seule' : 'Bilan global'}</h3>
        {cancelled && (
          <p className="lc-alert">
            Événement annulé. Les montants ne représentent pas nécessairement des sommes dues à
            l’organisateur.
          </p>
        )}
        {i.mismatch && (
          <p className="lc-alert">
            Stock à vérifier. Catégorie manquante ou écart entre capacité, ventes et stock enregistré. Les
            lectures peuvent être décalées.
          </p>
        )}
        <p>
          Capacité, stock et remplissage concernent les catégories actives. Les ventes incluent les catégories
          désactivées.
        </p>
        <Metrics
          items={{
            'Réservations confirmées': g.reservations,
            'Acheteurs identifiés': g.buyers,
            'Places gratuites': g.free,
            'Places payantes': g.paid,
            'Prix moyen par place': money(g.average),
            'Prix moyen payant': money(g.averagePaid),
            'Commission Looga estimée (8 %)': money(g.commission),
            'Net estimé': money(g.net),
          }}
        />
        <p>{definitions}</p>
        <p>
          Lectures indépendantes au{' '}
          {new Date(report.generated).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })} (Abidjan). Les
          chiffres peuvent évoluer entre deux consultations.
        </p>
      </section>
      <section className="lc-card lc-stack">
        <div className="lc-between">
          <h3>Évolution sur la période</h3>
          <div role="group" aria-label="Période" className="lc-subtabs">
            {(Object.keys(labels) as StatsPeriod[]).map((k) => (
              <button key={k} className="lc-button" aria-pressed={period === k} onClick={() => setPeriod(k)}>
                {labels[k]}
              </button>
            ))}
          </div>
        </div>
        <div className="lc-between">
          <strong aria-live="polite">
            {p.from} au {p.to}
          </strong>
          <button className="lc-button" disabled={download === 'loading'} onClick={exportCsv}>
            Exporter les statistiques CSV
          </button>
        </div>
        {download === 'error' && <p role="alert">Export indisponible. Réessayez.</p>}
        <p>
          {dates} {closed && 'Période arrêtée à la dernière activité datée disponible.'}
        </p>
        {p.limited && <p>Historique limité aux 3 660 derniers jours.</p>}
        {p.sales ? (
          <>
            <Metrics
              items={{
                'Brut sur la période': money(p.sales.gross),
                'Places réservées': p.sales.reserved,
                Réservations: p.sales.reservations,
              }}
            />
            {p.sales.reserved ? (
              <div className="lc-plots">
                <Graph
                  area
                  title="Ventes brutes (FCFA)"
                  data={p.days}
                  series={{ gross: 'Par jour', cumulative: 'Cumul période' }}
                />
                <Graph
                  title="Réservations journalières"
                  data={p.days}
                  series={{ reserved: 'Places', reservations: 'Réservations' }}
                />
              </div>
            ) : (
              <p>Aucune réservation confirmée sur cette période.</p>
            )}
          </>
        ) : (
          <p>Historique commercial indisponible. Dates d’achat incomplètes.</p>
        )}
        <h3>Contrôles d’accès</h3>
        {s ? (
          <Metrics
            items={{
              'Total global': s.total,
              Valides: s.valid,
              Invalides: s.invalid,
              Répétés: s.already_used,
              Autres: s.other,
              'Sur la période': value(p.checks),
            }}
          />
        ) : (
          <p>Contrôles indisponibles.</p>
        )}
        {p.hourly && p.checks ? (
          <div className="lc-plots">
            <Graph title="Contrôles par jour" data={p.days} series={{ checks: 'Contrôles' }} />
            <Graph
              title="Contrôles par heure de la journée"
              hour
              data={p.hourly}
              series={{ total: 'Contrôles' }}
            />
          </div>
        ) : (
          <p>
            {p.checks === 0 ? 'Aucun contrôle sur cette période.' : 'Historique des contrôles indisponible.'}
          </p>
        )}
        <p>
          Admissions et taux indisponibles. Un contrôle valide ne précise pas le nombre de places admises.
        </p>
      </section>
      <h3>Performance par catégorie · bilan global</h3>
      {!i.categories.length && <p>Aucune catégorie configurée.</p>}
      <div className="lc-plots">
        {i.categories.map((c) => (
          <article className="lc-card" key={c.id}>
            <h3>{c.name}</h3>
            <p>
              {i.unknown.includes(c.id) ? 'Historique incomplet' : c.is_active ? 'Active' : 'Désactivée'}
              {c.mismatch ? ' · Stock à vérifier' : ''}
            </p>
            <Metrics
              items={{
                Capacité: value(i.unknown.includes(c.id) ? null : c.stock_total),
                Disponible: value(i.unknown.includes(c.id) ? null : c.stock_remaining),
                'Places vendues': c.sold,
                'Ventes brutes': money(c.revenue),
                Remplissage: pct(c.fill_percent),
                'Prix moyen': money(c.average),
                'Part des places': pct(c.seatShare),
                'Part des ventes': pct(c.grossShare),
              }}
            />
            {c.fill_percent !== null && c.fill_percent <= 100 && (
              <progress aria-label={'Remplissage ' + c.name} max={100} value={c.fill_percent} />
            )}
          </article>
        ))}
      </div>
    </div>
  )
}
