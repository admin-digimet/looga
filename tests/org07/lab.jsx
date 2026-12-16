import React from 'react'
import { createRoot } from 'react-dom/client'
import Settings from '../../looga-dashboard/app/(dashboard)/settings/SettingsClient'
import '../../looga-dashboard/app/(dashboard)/settings/settings.css'
import '../../looga-dashboard/app/(dashboard)/settings/org07.css'
import Review from '../../back-office/app/(admin)/verification/Review'
import Profile from '../../looga-webapp/app/organisateur/[id]/ProfileView'
import { FinancialCard } from '../../looga-dashboard/components/wallet/FinancialCard'
import '../../looga-dashboard/components/wallet/fin.css'
const n = Number(location.search.slice(1))
const time = '2026-04-10T12:00:00Z'
const state =
  { 12: 'pending', 13: 'more', 14: 'verified', 15: 'refused', 20: 'verified' }[n] || 'pending'
const logo = '/brand',
  cover = '/banner'
const name = 'Studio Lagune'
const r = {
  ref: '00000000-0000-4000-8000-000000000007',
  kind: 'solo',
  name,
  logo,
  state,
  revision: 1,
  count: 1,
  submitted: time,
  changed: time,
  validated: state === 'verified' ? time : null,
  steps: [{ action: 'submit', date: time }],
  history: [{ action: 'submit', happened: time }],
  reason:
    state === 'more' ? 'Ajouter un spécimen lisible.' : state === 'refused' ? 'Spécimen incomplet.' : '',
}
if (r.reason) r.steps.push({ action: state, reason: r.reason, date: '2026-04-11T12:00:00Z' })
const p = {
  id: 'lab',
  version: '1',
  name,
  logo,
  cover,
  city: 'Abidjan',
  kind: 'solo',
  description: 'Concerts et rencontres culturelles à Abidjan.',
  sectors: ['concerts'],
  links: { Instagram: 'https://instagram.com/studio_fictif' },
  requests: (n >= 12 && n <= 15) || n === 20 ? [r] : [],
  verified: true,
}
if (n === 8) Object.assign(p, { kind: '', description: '', city: '' })
if (n === 4) p.cover = null
window.fetch = async (url, { body }) => {
  if (url === '/api/verification') {
    const x = JSON.parse(body)
    if (x.action === 'decide') {
      r.state = x.state
      r.history.push({ action: x.state, happened: time + ' ', reason: x.reason })
    }
    return Response.json(x.action === 'queue' ? { counts: { pending: 1 }, total: 1, rows: [r] } : r)
  }
  window.calls = (window.calls || 0) + 1
  await new Promise((resolve) => setTimeout(resolve, 100))
  if (n === 19) return Response.json(null, { status: 503 })
  return Response.json({ ...p, ...JSON.parse(body.get('value')) })
}
createRoot(document.querySelector('main')).render(
  n === 26 ? (
    <div className="fin">
      <h1>Mon portefeuille</h1>
      <FinancialCard
        data={{ summary: { gross: 50000, fees: 4000, net: 46000, available: 0, held: 46000, paid: 0 } }}
        hidden={false}
        toggle={() => {}}
      />
    </div>
  ) : n >= 22 ? (
    <Review />
  ) : n === 21 ? (
    <Profile org={p} events={[{ id: 'event', title: 'Festival Lagune', event_date: '2099-12-01' }]} />
  ) : (
    <div className="pro-settings">
      <header>
        <h1>Paramètres</h1>
        <p>Gère les informations de ton organisation.</p>
      </header>
      <Settings initial={p} lab={false} url="/organisateur/lab" />
    </div>
  ),
)
