'use client'

import { useState, useEffect, type FormEvent } from 'react'
import { initialRegisterState, transitionRegister } from '@/lib/register/model'
import { validateProfile, hasErrors } from '@/lib/register/validation'
import type { RegisterDraft, RegisterErrors, RegisterProfile, RegisterIssue } from '@/lib/register/types'

type Field = keyof RegisterProfile
const labels: Record<Field, string> = {
  lastName: 'Nom', firstNames: 'Prénom(s)', birthDate: 'Date de naissance',
  email: 'Adresse e-mail', phoneDial: 'Indicatif', phoneNational: 'Téléphone',
}
const order: Field[] = ['lastName', 'firstNames', 'birthDate', 'email', 'phoneDial', 'phoneNational']
const message = (field: Field, issue?: RegisterIssue): string => {
  if (!issue) return ''
  if (issue === 'required') return field === 'phoneDial' ? 'Renseigne un indicatif.' : 'Ce champ est obligatoire.'
  if (issue === 'underage') return 'Tu dois avoir au moins 18 ans pour créer un compte.'
  if (field === 'birthDate') return 'Renseigne une date de naissance valide.'
  if (field === 'email') return 'Renseigne une adresse e-mail valide.'
  if (field === 'phoneNational') return 'Vérifie le numéro et son indicatif (10 chiffres pour +225).'
  return 'Vérifie cette information.'
}
const today = () => new Date().toISOString().slice(0, 10)

export default function ProfileStep() {
  const [draft, setDraft] = useState<RegisterDraft>(initialRegisterState)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [attempted, setAttempted] = useState(false)
  const [ready, setReady] = useState(false)
  const [checked, setChecked] = useState(false)
  const [date, setDate] = useState('')
  useEffect(() => { setDate(today()); setReady(true) }, [])

  function edit(field: Field, value: string) {
    const next = transitionRegister(draft, { type: 'edit-profile', patch: { [field]: value } }, today()).state
    if (next.kind !== 'draft') return
    setDraft(next)
    setChecked(false)
    if (attempted) setErrors(validateProfile(next.profile, today()))
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const issues = validateProfile(draft.profile, today())
    setAttempted(true)
    setErrors(issues)
    setChecked(!hasErrors(issues))
    const first = order.find(field => issues[field])
    if (first) document.getElementById('or-' + first)?.focus()
    // I01.10.06 will add the simulated e-mail challenge.
    // No challenge, stage advancement, real transport, account or session here.
  }
  const describedBy = (field: Field, hint?: string) =>
    [hint, errors[field] ? 'or-error-' + field : undefined].filter(Boolean).join(' ') || undefined
  const error = (field: Field) => errors[field] ? <p id={'or-error-' + field} className="or-field-error">{message(field, errors[field])}</p> : null
  const input = (field: Field, type: string, placeholder: string, hint?: string) => (
    <div className="or-field">
      <label htmlFor={'or-' + field}>{labels[field]}</label>
      <input id={'or-' + field} type={type} required value={draft.profile[field]} placeholder={placeholder}
        disabled={!ready} autoComplete="off" max={type === 'date' ? date || undefined : undefined}
        aria-invalid={Boolean(errors[field])} aria-describedby={describedBy(field, hint)}
        onChange={event => edit(field, event.target.value)} />
      {hint === 'or-age-hint' && <p className="or-field-hint" id={hint}>Tu dois avoir au moins 18 ans.</p>}
      {hint === 'or-email-hint' && <p className="or-field-hint" id={hint}>Ton adresse sera vérifiée à l'étape suivante.</p>}
      {error(field)}
    </div>
  )
  return (
    <form className="or-profile-form" noValidate autoComplete="off" onSubmit={submit} aria-labelledby="or-stage-title">
      <div className="or-profile-intro">
        <h2 id="or-stage-title">Tes informations personnelles</h2>
        <p>Pour commencer, parle-nous un peu de toi. Tous les champs sont obligatoires.</p>
      </div>
      <div className="or-name-grid">
        {input('lastName', 'text', 'Ex. Kouassi')}
        {input('firstNames', 'text', 'Ex. Alex')}
      </div>
      {input('birthDate', 'date', '', 'or-age-hint')}
      {input('email', 'email', 'exemple@exemple.test', 'or-email-hint')}
      <fieldset className="or-phone-field">
        <legend>Téléphone</legend>
        <div className="or-phone-grid">
          <div className="or-field">
            <label htmlFor="or-phoneDial">Indicatif</label>
            <input id="or-phoneDial" type="tel" inputMode="tel" list="or-dials" value={draft.profile.phoneDial}
              required disabled={!ready} autoComplete="off" aria-invalid={Boolean(errors.phoneDial)}
              aria-describedby={describedBy('phoneDial', 'or-phone-hint')}
              onChange={event => edit('phoneDial', event.target.value)} />
            <datalist id="or-dials">
              {[
                ['+225', 'Côte d’Ivoire'], ['+221', 'Sénégal'], ['+223', 'Mali'], ['+226', 'Burkina Faso'],
                ['+229', 'Bénin'], ['+228', 'Togo'], ['+227', 'Niger'], ['+245', 'Guinée-Bissau'],
                ['+224', 'Guinée'], ['+233', 'Ghana'], ['+237', 'Cameroun'], ['+241', 'Gabon'],
                ['+243', 'RD Congo'], ['+212', 'Maroc'], ['+33', 'France'], ['+44', 'Royaume-Uni'], ['+1', 'Amérique du Nord'],
              ].map(([dial, country]) => <option key={dial} value={dial} label={country} />)}
            </datalist>
            {error('phoneDial')}
          </div>
          <div className="or-field">
            <label htmlFor="or-phoneNational">Numéro</label>
            <input id="or-phoneNational" type="tel" inputMode="tel" value={draft.profile.phoneNational}
              placeholder={draft.profile.phoneDial === '+225' ? '00 00 00 00 00' : 'Numéro national'}
              required disabled={!ready} autoComplete="off" aria-invalid={Boolean(errors.phoneNational)}
              aria-describedby={describedBy('phoneNational', 'or-phone-hint')}
              onChange={event => edit('phoneNational', event.target.value)} />
            {error('phoneNational')}
          </div>
        </div>
        <p className="or-field-hint" id="or-phone-hint">Choisis ou saisis l’indicatif international. Le téléphone n’est pas vérifié ici.</p>
      </fieldset>
      <p className="or-preview-note">Prévisualisation locale : utilise uniquement des données fictives. Aucun compte n’est créé.</p>
      <div className="or-actions">
        <button type="submit" className="or-continue" disabled={!ready}>Continuer <span aria-hidden="true">→</span></button>
        {attempted && hasErrors(errors) && <p className="or-form-error" role="alert">Vérifie les champs signalés.</p>}
        {checked && <p className="or-form-success" role="status">Profil valide dans la simulation. La vérification e-mail sera intégrée au prochain lot.</p>}
      </div>
    </form>
  )
}
