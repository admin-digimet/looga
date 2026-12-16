'use client'
// Mounted only in a disposable local copy. No storage, API, provider or real identity.
import { useState, useRef } from 'react'
import { formatXof as fmt } from '../../looga-dashboard/lib/wallet/formatters'
import '../../looga-dashboard/components/wallet/fin.css'
const operators = ['Wave', 'Orange Money', 'MTN MoMo', 'Moov Money']
const blank = { id: '', name: '', method: operators[0], phone: '' }
type Account = typeof blank
export default function WithdrawalLab() {
  const [balance, setBalance] = useState(670000),
    [amount, input] = useState(''),
    [step, go] = useState(0)
  const [accounts, save] = useState<Account[]>([]),
    [account, edit] = useState(blank),
    [primary, setPrimary] = useState('')
  const [remember, keep] = useState(false),
    [checked, check] = useState(false),
    [reference, setRef] = useState('')
  const locked = useRef(false)
  const value = Number(amount)
  const valid =
    /^[1-9]\d*$/.test(amount) &&
    Number.isSafeInteger(value) &&
    value >= 1000 &&
    value <= balance &&
    value <= 1000000
  const ready = /^\d{10}$/.test(account.phone) && account.name.trim().split(/\s+/).length >= 2
  const current = accounts.find((a) => a.id === primary)
  function rememberAccount() {
    if (!ready) return
    const row = { ...account, id: account.id || crypto.randomUUID() }
    save([...accounts.filter((a) => a.id !== row.id), row])
    edit(row)
    if (!current) setPrimary(row.id)
  }
  function confirmLocal() {
    if (locked.current || !checked || !valid || !ready) return
    locked.current = true
    const ref = 'SIM-' + crypto.randomUUID()
    if (remember) rememberAccount()
    setBalance(balance - value)
    setRef(ref)
    go(3)
  }
  return (
    <main className="fin">
      <button
        onClick={() => {
          edit(current ?? blank)
          go(0)
          locked.current = false
          input('')
          check(false)
          keep(false)
          document.querySelector('dialog')?.showModal()
        }}
      >
        Retrait fictif
      </button>
      <dialog aria-label="Simulation locale">
        <div className="fin-row">
          <strong>LOOGA PRO · Simulation locale</strong>
          <button onClick={() => document.querySelector('dialog')?.close()}>Fermer</button>
        </div>
        <p>Données fictives uniquement. Aucun transfert.</p>
        {step === 0 && (
          <>
            <h2>Retirer mes fonds</h2>
            <p>Solde disponible</p>
            <strong className="fin-amount">{fmt(balance)}</strong>
            <div className="fin-tools">
              <label>
                Montant à retirer
                <input inputMode="numeric" value={amount} onChange={(e) => input(e.target.value)} />
              </label>
              <button onClick={() => input(String(balance))}>Retirer la totalité</button>
            </div>
            {amount && !valid && (
              <p role="alert">Minimum 1 000 FCFA, dans la limite du solde et du plafond simulé.</p>
            )}
            <p>Mode de reversement</p>
            <div className="fin-actions">
              <button className="fin-primary" aria-pressed>
                Mobile Money
              </button>
              <button disabled>Virement bancaire · Prochainement disponible</button>
            </div>
            <dl>
              <div>
                <dt>Montant demandé</dt>
                <dd>{valid ? fmt(value) : '—'}</dd>
              </div>
              <div>
                <dt>Solde restant</dt>
                <dd>{valid ? fmt(balance - value) : '—'}</dd>
              </div>
            </dl>
            <button disabled={!valid} className="fin-primary" onClick={() => go(1)}>
              Continuer
            </button>
          </>
        )}
        {step === 1 && (
          <>
            <h2>Mobile Money</h2>
            {accounts.map((a) => (
              <div key={a.id} className="fin-tools">
                <button onClick={() => edit(a)}>
                  {a.method} •••• {a.phone.slice(-4)} {primary === a.id ? '★' : ''}
                </button>
                <button onClick={() => setPrimary(a.id)}>Par défaut</button>
                <button
                  onClick={() => {
                    save(accounts.filter((x) => x.id !== a.id))
                    if (account.id === a.id) edit(blank)
                    if (primary === a.id) setPrimary(accounts.find((x) => x.id !== a.id)?.id || '')
                  }}
                >
                  Supprimer
                </button>
              </div>
            ))}
            <div className="fin-tools">
              <button onClick={() => edit(blank)}>Ajouter un compte</button>
              <label>
                Opérateur
                <select
                  value={account.method}
                  onChange={(e) => edit({ ...account, method: e.target.value })}
                >
                  {operators.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
              <label>
                Numéro +225
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={account.phone}
                  onChange={(e) => edit({ ...account, phone: e.target.value })}
                />
              </label>
              <label>
                Nom et prénom du titulaire
                <input
                  maxLength={70}
                  value={account.name}
                  onChange={(e) => edit({ ...account, name: e.target.value })}
                />
              </label>
              <button disabled={!ready} onClick={rememberAccount}>
                {account.id ? 'Modifier' : 'Enregistrer'}
              </button>
            </div>
            <label>
              <input type="checkbox" checked={remember} onChange={(e) => keep(e.target.checked)} />{' '}
              Conserver ce compte dans la simulation
            </label>
            <p>Identité du titulaire à vérifier avant tout transfert.</p>
            <div className="fin-actions">
              <button onClick={() => go(0)}>Retour</button>
              <button
                className="fin-primary"
                disabled={!ready}
                onClick={() => {
                  check(false)
                  go(2)
                }}
              >
                Continuer
              </button>
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h2>Confirmer le retrait</h2>
            <dl>
              {Object.entries({
                'Montant du retrait': fmt(value),
                Opérateur: account.method,
                Numéro: '+225 ' + account.phone,
                Titulaire: account.name,
                'Délai cible': 'Sous 24 heures',
                Frais: fmt(0),
                'Montant à recevoir': fmt(value),
                'Solde après demande': fmt(balance - value),
              }).map(([key, v]) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <p>
              Validation administrative obligatoire. Restitution après refus définitif et vérification de
              l’absence de transfert.
            </p>
            <label>
              <input type="checkbox" checked={checked} onChange={(e) => check(e.target.checked)} /> Je
              confirme les informations de cette simulation.
            </label>
            <div className="fin-actions">
              <button onClick={() => go(1)}>Retour</button>
              <button disabled={!checked} onClick={confirmLocal} className="fin-primary">
                Confirmer le retrait
              </button>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <h2>Réservation simulée</h2>
            <p>{reference}</p>
            <p>Solde restant · {fmt(balance)}</p>
          </>
        )}
      </dialog>
    </main>
  )
}
