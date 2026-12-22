import type { PublicOrg } from '@/lib/api/organization'
import { CATEGORY_GROUPS } from '../../../../packages/event-ui/category-catalog'
import { link } from '../../../../packages/event-ui/org07'
import './profile.css'
export type Upcoming = {
  id: string
  title: string
  event_date: string
  event_time: string
  status: string
  image?: string|null
}
export default function ProfileView({ org: p, events }: { org: PublicOrg; events: Upcoming[] }) {
  return (
    <main className="looga-public">
      <article>
        <div className="banner">{p.cover && <img src={p.cover} alt="" />}</div>
        <div className="monogram">
          {p.logo ? <img referrerPolicy="no-referrer" src={p.logo} alt="" /> : p.name[0]}
        </div>
        <h1>
          {p.name} {p.verified && <small title="Identité vérifiée par Looga">✓ Vérifié</small>}
        </h1>
        {p.city && <p>{p.city} · Côte d’Ivoire</p>}
        <div>
          {CATEGORY_GROUPS.filter((g) => p.sectors?.includes(g.value)).map((g) => (
            <small key={g.value}>{g.label}</small>
          ))}
        </div>
        {p.description && <p>{p.description}</p>}
        {Object.entries(p.links || {}).map(([key, v]) => {
          const href = link(key, v)
          return (
            href && (
              <a
                key={key}
                rel="noopener noreferrer nofollow"
                target="_blank"
                href={href.startsWith('+') ? 'https://wa.me/' + href.slice(1) : href}
              >
                {key} ↗
              </a>
            )
          )
        })}
        <h2>Événements à venir</h2>
        {events.length ? (
          events.map((e) => (
            <a className="listing" key={e.id} href={'/events/' + e.id}>
              {e.image&&<img className="listing-cover" src={e.image} alt=""/>}
              {e.title} · {new Date(e.event_date + 'T12:00:00Z').toLocaleDateString('fr-FR')} ↗
            </a>
          ))
        ) : (
          <p>Aucun événement à venir.</p>
        )}
      </article>
    </main>
  )
}
