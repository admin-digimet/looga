'use client'

import { useState, useEffect, type FormEvent } from 'react'
import { initialRegisterState, transitionRegister } from '@/lib/register/model'
import { validateProfile, hasErrors } from '@/lib/register/validation'
import { createPreviewEmailAdapter, type PreviewEmailSnapshot } from '@/lib/register/preview-email'
import type { PreviewEmailChallenge, RegisterDraft, RegisterErrors, RegisterProfile, RegisterIssue } from '@/lib/register/types'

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
  const [adapter] = useState(() => createPreviewEmailAdapter())
  const [challenge, setChallenge] = useState<PreviewEmailChallenge | null>(null)
  const [snapshot, setSnapshot] = useState<PreviewEmailSnapshot | null>(null)
  const [code, setCode] = useState('')
  const [otpError, setOtpError] = useState('')
  const [date, setDate] = useState('')
  useEffect(() => { setDate(today()); setReady(true) }, [])

  useEffect(() => {
    if (!challenge) return
    const timer = window.setInterval(() => setSnapshot(adapter.snapshot()), 250)
    document.getElementById('or-otp')?.focus()
    return () => window.clearInterval(timer)
  }, [adapter, challenge])
  useEffect(() => {
    if (draft.stage === 'organization') document.getElementById('or-stage-title')?.focus()
  }, [draft.stage])

  function edit(field: Field, value: string) {
    const next = transitionRegister(draft, { type: 'edit-profile', patch: { [field]: value } }, today()).state
    if (next.kind !== 'draft') return
    setDraft(next)
    if (attempted) setErrors(validateProfile(next.profile, today()))
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const issues = validateProfile(draft.profile, today())
    setAttempted(true)
    setErrors(issues)
    const first = order.find(field => issues[field])
    if (first) { document.getElementById('or-' + first)?.focus(); return }
    issueCode()
  }
  function issueCode() {
    try {
      const nextChallenge = adapter.request(draft.profile.email)
      const result = transitionRegister(draft, { type: 'email-challenge', challenge: nextChallenge }, today())
      if (result.state.kind !== 'draft' || hasErrors(result.errors)) {
        adapter.cancel()
        setErrors(result.errors)
        return
      }
      setDraft(result.state)
      setChallenge(nextChallenge)
      setSnapshot(adapter.snapshot())
      setCode('')
      setOtpError('')
    } catch {
      setOtpError('Le code ne peut pas être renouvelé maintenant. Réessaie après le délai indiqué.')
    }
  }
  function changeEmail() {
    adapter.cancel()
    setChallenge(null)
    setSnapshot(null)
    setCode('')
    setOtpError('')
    setDraft({ ...draft, verification: { status: 'unverified' } })
    window.requestAnimationFrame(() => document.getElementById('or-email')?.focus())
  }
  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!challenge) return
    if (!/^\d{6}$/.test(code)) { setOtpError('Saisis les 6 chiffres du code.'); document.getElementById('or-otp')?.focus(); return }
    const result = adapter.verify(challenge, code)
    setSnapshot(adapter.snapshot())
    if (result.kind === 'simulation-rejected') {
      setOtpError(result.reason === 'expired' ? 'Le code a expiré. Demande un nouveau code.' :
        result.reason === 'locked' ? 'Cinq tentatives utilisées. Demande un nouveau code.' : 'Code incorrect. Vérifie les chiffres et réessaie.')
      document.getElementById('or-otp')?.focus()
      return
    }
    const verified = transitionRegister(draft, { type: 'email-result', result }, today())
    if (verified.state.kind !== 'draft' || hasErrors(verified.errors)) { setOtpError('Cette vérification n’est plus valide. Modifie ton adresse.'); return }
    const next = transitionRegister(verified.state, { type: 'continue' }, today())
    if (next.state.kind !== 'draft' || hasErrors(next.errors)) { setOtpError('Le profil doit être vérifié à nouveau.'); return }
    adapter.cancel()
    setDraft(next.state)
    setChallenge(null)
    setSnapshot(null)
    setCode('')
    setOtpError('')
  }
  const steps = [{ key: 'profile', label: 'Profil' }, { key: 'organization', label: 'Organisation' }, { key: 'security', label: 'Sécurité' }]
  const activeIndex = steps.findIndex(step => step.key === draft.stage)
  const stepper = (
    <ol className="or-steps" aria-label="Étapes de l’inscription">
      {steps.map((step, index) => (
        <li key={step.key} aria-current={index === activeIndex ? 'step' : undefined} data-complete={index < activeIndex ? 'true' : undefined}>
          <span className="or-step-number" aria-hidden="true">{index < activeIndex ? '✓' : index + 1}</span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  )
  if (draft.stage === 'organization') return <>{stepper}
    <section className="or-stage-slot" aria-labelledby="or-stage-title">
      <h2 id="or-stage-title" tabIndex={-1}>Ton organisation</h2>
      <p className="or-form-success" role="status">Adresse e-mail vérifiée dans la simulation.</p>
      <p>Les informations de ton organisation seront intégrées au prochain lot.</p>
      <p className="or-local-note">Prévisualisation locale — aucun compte créé.</p>
    </section>
  </>
  const clock = (seconds: number) => String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  if (challenge && snapshot) return <>{stepper}
    <form className="or-profile-form or-otp-form" noValidate autoComplete="off" onSubmit={verify} aria-labelledby="or-stage-title">
      <div className="or-profile-intro">
        <h2 id="or-stage-title">Vérifie ton adresse e-mail.</h2>
        <p>Saisis le code à 6 chiffres associé à <strong className="or-email-address">{challenge.email}</strong>.</p>
      </div>
      <p className="or-preview-note">Simulation locale : aucun e-mail envoyé. Code de démonstration : <strong data-testid="or-demo-code">{snapshot.demoCode}</strong>.</p>
      <div className="or-field">
        <label htmlFor="or-otp">Code à 6 chiffres</label>
        <input id="or-otp" className="or-otp-input" type="text" inputMode="numeric" autoComplete="off" value={code} maxLength={6}
          required aria-invalid={Boolean(otpError)} aria-describedby={'or-otp-hint' + (otpError ? ' or-otp-error' : '')}
          onChange={event => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setOtpError('') }} />
        <p className="or-field-hint" id="or-otp-hint">Validité : <span data-testid="or-otp-validity">{clock(snapshot.remaining)}</span> · Tentatives restantes : {snapshot.attemptsLeft}</p>
        {otpError && <p id="or-otp-error" className="or-field-error" role="alert">{otpError}</p>}
        {!snapshot.remaining && <p className="or-field-error" role="status">Code expiré.</p>}
      </div>
      <div className="or-actions">
        <button type="submit" className="or-continue" disabled={!snapshot.remaining || !snapshot.attemptsLeft}>Vérifier mon adresse</button>
        <button type="button" className="or-secondary" disabled={snapshot.resendIn > 0} onClick={issueCode}>Renvoyer le code{snapshot.resendIn > 0 ? ' dans ' + clock(snapshot.resendIn) : ''}</button>
        <button type="button" className="or-secondary" onClick={changeEmail}>Modifier mon adresse e-mail</button>
      </div>
    </form>
  </>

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
  return (<>
    {stepper}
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
        {otpError && <p className="or-form-error" role="alert">{otpError}</p>}
      </div>
    </form>
  </>)
}
