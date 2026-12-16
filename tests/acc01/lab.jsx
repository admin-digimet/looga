import React from 'react'
import { createRoot } from 'react-dom/client'
import { AccountWorkspace } from '../../looga-dashboard/app/(dashboard)/account/AccountLogout'
import '../../looga-dashboard/app/(dashboard)/account/account.css'
import '../../looga-dashboard/app/(dashboard)/settings/settings.css'
import Settings from '../../looga-dashboard/app/(dashboard)/settings/SettingsClient'
import '../../looga-dashboard/app/(dashboard)/settings/org07.css'
import { FinancialCard } from '../../looga-dashboard/components/wallet/FinancialCard'
import '../../looga-dashboard/components/wallet/fin.css'
const n = Number(location.search.slice(1))
const profile = {
  family: 'Spécimen',
  given: 'Camille',
  name: 'Camille Spécimen',
  birth: '',
  revision: '1',
  photo: null,
  override: false,
}
const empty = { value: '', status: '' }
window.calls = 0
window.fetch = async (url, { body }) => {
  const op = body.get('action')
  if (op === 'devices')
    return Response.json({
      devices: [
        {
          current: true,
          device: 'Ordinateur',
          browser: 'Chrome',
          system: 'Linux',
          created: '2026-05-02T10:00:00Z',
        },
        { device: 'Mobile', browser: 'Safari', system: 'iOS', created: '2026-04-30T12:00:00Z' },
      ],
    })
  if (op === 'review')
    return Response.json({
      eligible: n === 24,
      reasons: n === 24 ? [] : ['owner', 'balance', 'events', 'policy'],
    })
  if (op !== 'save') throw Error('Simulation uniquement')
  window.calls++
  await new Promise((done) => setTimeout(done, 100))
  if (n === 28) return Response.json({ error: 'Enregistrement impossible. Réessaie.' }, { status: 503 })
  return Response.json({
    profile: {
      ...profile,
      revision: '2',
      family: body.get('family'),
      name: 'Camille ' + body.get('family'),
    },
  })
}
createRoot(document.querySelector('#lab')).render(
  n === 29 ? (
    <div className="fin">
      <h1>Mon portefeuille</h1>
      <FinancialCard
        data={{ summary: { gross: 0, fees: 0, net: 0, held: 0, available: 0, paid: 0 } }}
        hidden={false}
        toggle={() => {}}
      />
    </div>
  ) : n === 30 ? (
    <div className="pro-settings">
      <h1>Paramètres</h1>
      <Settings
        initial={{
          id: 'org',
          version: '1',
          name: 'Studio Lagune',
          description: 'Événements fictifs',
          kind: 'solo',
          city: 'Abidjan',
          sectors: ['concerts'],
          links: {},
          requests: [],
          logo: '/brand',
        }}
        url="/organisateur/lab"
        lab={false}
      />
    </div>
  ) : (
    <div className="pro-account">
      <header>
        <h1>Mon compte</h1>
        <p>Gère ton identité personnelle et sécurise ton compte.</p>
      </header>
      {n === 25 ? (
        <section className="account-panel acc">
          <h2>Simulation locale terminée</h2>
          <p>Compte synthétique supprimé dans le laboratoire jetable.</p>
        </section>
      ) : (
        <AccountWorkspace
          name={profile.name}
          avatar={n === 4 ? '/brand' : null}
          initial={profile}
          role="Organisateur"
          email={{ value: 'specimen@example.invalid', status: n === 12 ? 'Non vérifié' : 'Vérifié' }}
          phone={empty}
          pendingEmail={n === 13 ? 'nouveau@example.invalid' : null}
          pendingPhone={n === 15 ? '+2250000000000' : null}
          providers={['E-mail']}
          mail={true}
          sms={[14, 15].includes(n)}
          web=""
          available
        />
      )}
    </div>
  ),
)
