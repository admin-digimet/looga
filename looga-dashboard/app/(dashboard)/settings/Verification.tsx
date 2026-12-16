import { useState } from 'react'
import { kinds, proofs, states, type Profile } from '../../../../packages/event-ui/org07'
const cards: Record<string, string[]> = {
  none: [
    'Organisation non vérifiée',
    'Renforce la confiance de ta communauté.',
    'Demander la vérification',
  ],
  pending: [
    'Vérification en cours',
    'Nous avons reçu tes justificatifs. Notre équipe examine actuellement ta demande.',
    'Consulter ma demande',
  ],
  verified: [
    'Ton organisation est vérifiée !',
    'Ton badge de vérification est désormais visible sur ton profil et tes événements.',
    'Voir mon profil public',
  ],
  more: [
    'Informations complémentaires nécessaires',
    'Notre équipe a besoin de justificatifs supplémentaires pour poursuivre la vérification.',
    'Compléter ma demande',
  ],
  refused: [
    'Demande non acceptée',
    'Consulte le motif de refus et transmets une nouvelle demande si nécessaire.',
    'Consulter le motif',
  ],
}
const date = (s: string) => new Date(s).toLocaleString('fr-FR', { timeZone: 'Africa/Abidjan' })
export function Verification({
  profile: p,
  url,
  lab,
  send,
}: {
  profile: Profile
  url: string
  lab: boolean
  send: (op: string, f: FormData) => Promise<boolean>
}) {
  const [open, set] = useState(false)
  const r = p.requests[0],
    state = cards[r?.state] ? r.state : 'none'
  const [title, message, action] = cards[state]
  return (
    <>
      <small>{states[state]} · Gratuit</small>
      <h3>{title}</h3>
      <p>{message}</p>
      {state === 'none' && <strong>Fais vérifier ton organisation</strong>}
      <p>
        Le badge atteste de la vérification d’identité par Looga. Il ne garantit ni les événements ni les
        transactions et ne débloque aucun reversement.
      </p>
      {state === 'verified' ? (
        url && (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {action} ↗
          </a>
        )
      ) : (
        <button type="button" onClick={() => set(!open)} aria-expanded={open}>
          {action}
        </button>
      )}
      {open && state !== 'pending' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            if (lab && (await send(state === 'more' ? 'more' : 'submit', new FormData(e.currentTarget))))
              set(false)
          }}
        >
          <h3>{kinds[p.kind] || 'Renseigne d’abord le type d’organisateur.'}</h3>
          <p>
            Documents privés, réservés au propriétaire et aux examinateurs habilités. PDF, JPG ou PNG, 5
            Mo maximum par document.
          </p>
          <strong>
            {lab
              ? 'Laboratoire · spécimens fictifs exclusivement'
              : 'Collecte fermée. Aucun justificatif réel ne peut être envoyé.'}
          </strong>
          <input type="hidden" name="ref" value={r?.ref || ''} />
          <input type="hidden" name="revision" value={r?.revision || 0} />
          <fieldset disabled={!lab || !p.kind}>
            {proofs[p.kind]?.map((label, i) => (
              <label key={label}>
                {label}
                <input
                  required
                  type="file"
                  name={'doc' + i}
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    e.target.setCustomValidity(
                      f &&
                        (f.size > 5242880 ||
                          !['image/jpeg', 'image/png', 'application/pdf'].includes(f.type))
                        ? 'Format ou taille invalide'
                        : '',
                    )
                  }}
                />
              </label>
            ))}
            <label>
              <input type="checkbox" required name="certified" value="yes" /> Je certifie l’authenticité
              des justificatifs.
            </label>
            <button className="primary">Envoyer ma demande</button>
          </fieldset>
        </form>
      )}
      {p.requests.length > 0 && <h3>Historique des demandes</h3>}
      {p.requests.map((c, i) => (
        <details key={c.ref} open={!i && (open || !!c.reason)}>
          <summary>
            {states[c.state]} · {date(c.submitted)}
          </summary>
          Réf. {c.ref}
          <p>Mise à jour le {date(c.changed)}</p>
          {c.validated && <p>Validation le {date(c.validated)}</p>}
          {c.steps.map((h) => (
            <p key={h.date}>
              {date(h.date)} ·{' '}
              {states[h.action] ||
                (
                  { submit: 'Envoi', more: 'Complément', renew: 'Renouvellement' } as Record<
                    string,
                    string
                  >
                )[h.action]}{' '}
              {h.reason}
            </p>
          ))}
          {Array.from({ length: c.count }, (_, j) => (
            <button
              type="button"
              key={j}
              onClick={() => {
                const f = new FormData()
                f.set('ref', c.ref)
                f.set('index', String(j + 1))
                void send('file', f)
              }}
            >
              Justificatif {j + 1}
            </button>
          ))}
        </details>
      ))}
    </>
  )
}
export function Preferences() {
  const switches = (labels: string[]) =>
    labels.map((label, i) => (
      <label key={label} className="toggle">
        {label}
        <input type="checkbox" role="switch" disabled checked={i !== 4} />
      </label>
    ))
  return (
    <>
      <p>Adapte Looga à tes habitudes de travail.</p>
      <strong>Prochainement disponible</strong>
      <p>Aperçu des réglages futurs. Aucun choix n’est enregistré.</p>
      <h3>Notifications</h3>
      {switches([
        'Nouvelles ventes',
        'Activité des événements',
        'Activité de l’équipe',
        'Activité financière',
        'Actualités Looga',
      ])}
      <p>Les alertes critiques de sécurité resteront obligatoires.</p>
      <h3>Paramètres régionaux</h3>
      <p>Français · FCFA (XOF) · Africa/Abidjan (UTC+0)</p>
      <h3>Visibilité publique</h3>
      {switches(['Afficher mes réseaux sociaux', 'Afficher ma localisation'])}
    </>
  )
}
