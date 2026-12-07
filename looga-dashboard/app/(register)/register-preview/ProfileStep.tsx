'use client'

import { useState, useEffect, useRef, type FormEvent } from 'react'
import { initialRegisterState, transitionRegister } from '@/lib/register/model'
import { validateProfile, validateOrganization, effectivePublicName, validateSecurity, passwordLengthStatus, verifiedForEmail, hasErrors } from '@/lib/register/validation'
import { createPreviewEmailAdapter, type PreviewEmailSnapshot } from '@/lib/register/preview-email'
import { REGISTER_POLICY } from '@/lib/register/types'
import type { PreviewEmailChallenge, RegisterDraft, RegisterErrors, RegisterProfile, RegisterIssue, RegisterOrganization, RegisterSecurity, RegisterPreviewComplete, RegisterStage } from '@/lib/register/types'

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
// Local preview catalogue, not a statement of commercial or payout eligibility.
const countryCodes = 'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ')
const countryNames = new Intl.DisplayNames(['fr'], { type: 'region' })
const countries = countryCodes.filter(c => c !== 'CI').map(code => ({ code, label: countryNames.of(code) ?? code })).sort((a,b) => a.label.localeCompare(b.label,'fr'))


export default function ProfileStep() {
  const [draft, setDraft] = useState<RegisterDraft>(initialRegisterState)
  const [errors, setErrors] = useState<RegisterErrors>({})
  const [attempted, setAttempted] = useState(false)
  const [orgErrors, setOrgErrors] = useState<RegisterErrors>({})
  const [orgAttempted, setOrgAttempted] = useState(false)
  const [securityErrors, setSecurityErrors] = useState<RegisterErrors>({})
  const [securityAttempted, setSecurityAttempted] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)
  const [completion, setCompletion] = useState<RegisterPreviewComplete | null>(null)
  const [navigationError, setNavigationError] = useState('')
  const focusOnStage = useRef<string | null>(null)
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
    const target = focusOnStage.current
    focusOnStage.current = null
    if (target || completion || draft.stage === 'organization' || draft.stage === 'security') {
      (document.getElementById(target || 'or-stage-title') || document.getElementById('or-stage-title'))?.focus()
    }
  }, [draft.stage, completion])

  function goBack() {
    const result = transitionRegister(draft, { type: 'back' }, today())
    if (result.state.kind !== 'draft' || hasErrors(result.errors)) return
    setNavigationError('')
    setShowPassword(false)
    setShowConfirmation(false)
    focusOnStage.current = 'or-stage-title'
    setDraft(result.state)
  }
  // Recover the earliest invalid step without skipping any model transition.
  function recoverEarlierErrors(issues: RegisterErrors): boolean {
    const profileField = order.find(field => issues[field])
    const orgField = (['kind','publicName','countryCode','city','useOwnName'] as const).find(field => issues[field])
    const target: RegisterStage | null = profileField || issues.emailVerification ? 'profile' : orgField ? 'organization' : null
    if (!target || target === draft.stage) return false
    let current: RegisterDraft = draft
    while (current.stage !== target) {
      const result = transitionRegister(current, { type: 'back' }, today())
      if (result.state.kind !== 'draft' || hasErrors(result.errors)) return false
      current = result.state
    }
    setShowPassword(false)
    setShowConfirmation(false)
    if (target === 'profile') {
      setAttempted(true)
      setErrors(validateProfile(current.profile, today()))
      focusOnStage.current = 'or-' + (profileField || 'email')
      setNavigationError('Vérifie ton profil et ton adresse e-mail avant de continuer.')
    } else {
      setOrgAttempted(true)
      setOrgErrors(validateOrganization(current.profile, current.organization))
      focusOnStage.current = 'or-org-' + (orgField === 'useOwnName' ? 'kind' : orgField)
      setNavigationError('Vérifie les informations de ton organisation avant de continuer.')
    }
    setDraft(current)
    return true
  }

  function edit(field: Field, value: string) {
    const next = transitionRegister(draft, { type: 'edit-profile', patch: { [field]: value } }, today()).state
    if (next.kind !== 'draft') return
    setDraft(next)
    setNavigationError('')
    if (attempted) setErrors(validateProfile(next.profile, today()))
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const issues = validateProfile(draft.profile, today())
    setAttempted(true)
    setErrors(issues)
    const first = order.find(field => issues[field])
    if (first) { document.getElementById('or-' + first)?.focus(); return }
    setNavigationError('')
    if (verifiedForEmail(draft.verification, draft.profile.email)) {
      const result = transitionRegister(draft, { type: 'continue' }, today())
      if (result.state.kind === 'draft' && !hasErrors(result.errors)) {
        setDraft(result.state)
        return
      }
      setErrors(result.errors)
      setNavigationError('Vérifie les informations de ton profil.')
      return
    }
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
  function editOrganization(patch: Partial<RegisterOrganization>) {
    const result = transitionRegister(draft, { type: 'edit-organization', patch }, today())
    if (result.state.kind !== 'draft' || hasErrors(result.errors)) return
    setDraft(result.state)
    setNavigationError('')
    if (orgAttempted) setOrgErrors(validateOrganization(result.state.profile, result.state.organization))
  }
  function submitOrganization(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOrgAttempted(true)
    const issues = validateOrganization(draft.profile, draft.organization)
    if (!countryCodes.includes(draft.organization.countryCode)) issues.countryCode = 'invalid'
    if (hasErrors(issues)) {
      setOrgErrors(issues)
      const first = (['kind','publicName','countryCode','city'] as const).find(field => issues[field])
      if (first) document.getElementById('or-org-' + first)?.focus()
      return
    }
    const result = transitionRegister(draft, { type: 'continue' }, today())
    if (recoverEarlierErrors(result.errors)) return
    setOrgErrors(result.errors)
    if (result.state.kind === 'draft' && !hasErrors(result.errors)) { setNavigationError(''); setDraft(result.state) }
    else if (hasErrors(result.errors)) setNavigationError('Impossible de continuer. Vérifie les informations signalées.')
  }
  function editSecurity(patch: Partial<RegisterSecurity>) {
    const result = transitionRegister(draft, { type: 'edit-security', patch }, today())
    if (result.state.kind !== 'draft' || hasErrors(result.errors)) return
    setDraft(result.state)
    if (securityAttempted) setSecurityErrors(validateSecurity(result.state.security))
  }
  function submitSecurity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSecurityAttempted(true)
    const result = transitionRegister(draft, { type: 'complete-simulation' }, today())
    if (recoverEarlierErrors(result.errors)) return
    setSecurityErrors(result.errors)
    if (result.state.kind === 'simulation-complete' && !hasErrors(result.errors)) {
      // Retain only the model's minimal projection; discard the whole sensitive draft.
      setCompletion(result.state)
      setNavigationError('')
      setDraft(initialRegisterState())
      setErrors({})
      setOrgErrors({})
      setSecurityErrors({})
      setAttempted(false)
      setOrgAttempted(false)
      setSecurityAttempted(false)
      setShowPassword(false)
      setShowConfirmation(false)
      adapter.cancel()
      setChallenge(null)
      setSnapshot(null)
      setCode('')
      setOtpError('')
      return
    }
    const first = (['password','confirmation','termsAccepted'] as const).find(field => result.errors[field])
    if (first) document.getElementById('or-security-' + first)?.focus()
    else if (hasErrors(result.errors)) setNavigationError('Impossible de terminer. Vérifie les étapes précédentes.')
  }
  const steps = [{ key: 'profile', label: 'Profil' }, { key: 'organization', label: 'Organisation' }, { key: 'security', label: 'Sécurité' }]
  const activeIndex = completion ? steps.length : steps.findIndex(step => step.key === draft.stage)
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
  if (completion) return <>{stepper}
    <section className="or-welcome" aria-labelledby="or-stage-title">
      <span className="or-welcome-check" aria-hidden="true">✓</span>
      <p className="or-welcome-kicker">LES TROIS ÉTAPES SONT VALIDÉES</p>
      <h2 id="or-stage-title" tabIndex={-1}>Bienvenue, {completion.firstName} !</h2>
      <p className="or-form-success" role="status">Sécurité validée dans la simulation. Inscription simulée terminée.</p>
      <div className="or-welcome-identity">
        <span className="or-welcome-initials" aria-hidden="true">{completion.initials}</span>
        <div><p>Ton organisation</p><strong>{completion.publicName}</strong></div>
      </div>
      <p className="or-welcome-message">Une nouvelle aventure commence. Imagine ton prochain événement et fais vibrer ton public.</p>
      <p className="or-preview-note">Prévisualisation locale : aucun compte, aucune session ni acceptation juridique réelle n’a été créé. Le brouillon a été réinitialisé.</p>
      <button type="button" className="or-continue" onClick={() => { focusOnStage.current = 'or-stage-title'; setCompletion(null) }}>Recommencer la simulation <span aria-hidden="true">↗</span></button>
    </section>
  </>
  if (draft.stage === 'security') {
    const security = draft.security
    const status = passwordLengthStatus(security.password)
    const count = Array.from(security.password).length
    const securityError = (field: keyof RegisterSecurity) => {
      const issue = securityErrors[field]
      if (!issue) return null
      const detail = field === 'termsAccepted' ? 'Coche la case pour continuer la simulation.' :
        issue === 'mismatch' ? 'Les mots de passe ne correspondent pas.' :
        issue === 'tooShort' ? 'Utilise au moins 12 caractères.' : 'Ce champ est obligatoire.'
      return <p className="or-field-error" id={'or-security-error-' + field}>{detail}</p>
    }
    const described = (field: keyof RegisterSecurity, hint?: string) =>
      [hint, securityErrors[field] ? 'or-security-error-' + field : undefined].filter(Boolean).join(' ') || undefined
    return <>{stepper}
      <form className="or-profile-form or-security-form" noValidate autoComplete="off" onSubmit={submitSecurity} aria-labelledby="or-stage-title">
        <div className="or-profile-intro">
          <h2 id="or-stage-title" tabIndex={-1}>Sécurise ton compte.</h2>
          <p>Choisis un mot de passe pour ton futur compte organisateur.</p>
          <p className="or-org-verified" role="status">Organisation validée dans la simulation.</p>
        </div>
        <p className="or-preview-note">Simulation locale : utilise uniquement un mot de passe fictif. Aucun compte ni consentement juridique réel ne sera enregistré.</p>
        <div className="or-field">
          <label htmlFor="or-security-password">Mot de passe</label>
          <div className="or-secret-row">
            <input id="or-security-password" type={showPassword ? 'text' : 'password'} value={security.password} required autoComplete="off" aria-invalid={Boolean(securityErrors.password)} aria-describedby={described('password','or-security-length')}
              onChange={event => editSecurity({password:event.target.value})}/>
            <button type="button" className="or-secondary or-secret-toggle" aria-controls="or-security-password" aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword ? 'Masquer' : 'Afficher'}<span className="or-visually-hidden"> le mot de passe</span></button>
          </div>
          <div id="or-security-length" className="or-length-indicator">
            <div className="or-length-meter" data-length-status={status} aria-hidden="true"><span/><span/><span/></div>
            <p className="or-field-hint">Longueur : {count} caractère{count !== 1 ? 's' : ''} · {status === 'short' ? 'Trop court' : status === 'minimum' ? 'Minimum atteint' : 'Longueur recommandée atteinte'}. {REGISTER_POLICY.minimumPasswordLength} minimum, {REGISTER_POLICY.recommendedPasswordLength} recommandés. La longueur seule ne garantit pas la robustesse.</p>
          </div>
          {securityError('password')}
        </div>
        <div className="or-field">
          <label htmlFor="or-security-confirmation">Confirme ton mot de passe</label>
          <div className="or-secret-row">
            <input id="or-security-confirmation" type={showConfirmation ? 'text' : 'password'} value={security.confirmation} required autoComplete="off" aria-invalid={Boolean(securityErrors.confirmation)} aria-describedby={described('confirmation')}
              onChange={event => editSecurity({confirmation:event.target.value})}/>
            <button type="button" className="or-secondary or-secret-toggle" aria-controls="or-security-confirmation" aria-pressed={showConfirmation} onClick={()=>setShowConfirmation(!showConfirmation)}>{showConfirmation ? 'Masquer' : 'Afficher'}<span className="or-visually-hidden"> la confirmation</span></button>
          </div>
          {securityError('confirmation')}
        </div>
        <div className="or-field">
          <label className="or-consent" htmlFor="or-security-termsAccepted">
            <input id="or-security-termsAccepted" type="checkbox" required checked={security.termsAccepted} aria-invalid={Boolean(securityErrors.termsAccepted)} aria-describedby={described('termsAccepted','or-consent-hint')} onChange={event => editSecurity({termsAccepted:event.target.checked})}/>
            <span>J’accepte les conditions générales d’utilisation et la politique de confidentialité (simulation).</span>
          </label>
          <p className="or-field-hint" id="or-consent-hint">Les documents définitifs et la preuve d’acceptation seront intégrés avant l’activation réelle.</p>
          {securityError('termsAccepted')}
        </div>
        <div className="or-actions">
          <button type="submit" className="or-continue">Terminer la simulation <span aria-hidden="true">→</span></button>
          <button type="button" className="or-secondary or-back" onClick={goBack}>← Précédent</button>
          {navigationError && <p className="or-form-error" role="alert">{navigationError}</p>}
          {securityAttempted && hasErrors(securityErrors) && <p className="or-form-error" role="alert">Vérifie les champs signalés.</p>}
        </div>
      </form>
    </>
  }
  if (draft.stage === 'organization') {
    const organization = draft.organization
    const ownName = organization.kind === 'independent' && organization.useOwnName
    const orgError = (field: keyof RegisterOrganization) => orgErrors[field] ?
      <p className="or-field-error" id={'or-org-error-' + field}>{field === 'kind' ? 'Choisis ton type d’organisateur.' : field === 'countryCode' ? 'Sélectionne un pays.' : 'Ce champ est obligatoire.'}</p> : null
    const described = (field: keyof RegisterOrganization, hint?: string) =>
      [hint, orgErrors[field] ? 'or-org-error-' + field : undefined].filter(Boolean).join(' ') || undefined
    return <>{stepper}
      <form className="or-profile-form or-org-form" noValidate autoComplete="off" onSubmit={submitOrganization} aria-labelledby="or-stage-title">
        <div className="or-profile-intro">
          <h2 id="or-stage-title" tabIndex={-1}>Ton organisation</h2>
          <p>Dis-nous comment tu organises tes événements.</p>
          <p className="or-org-verified" role="status">Adresse e-mail vérifiée dans la simulation.</p>
        </div>
        <fieldset className="or-org-types" aria-describedby={described('kind')}>
          <legend>Type d’organisateur</legend>
          <div className="or-org-choices">
            <button id="or-org-kind" type="button" className="or-org-choice" aria-pressed={organization.kind === 'independent'} onClick={() => editOrganization({kind:'independent'})}>
              <strong>Organisateur indépendant</strong><span>J’organise des événements en mon nom.</span>
            </button>
            <button type="button" className="or-org-choice" aria-pressed={organization.kind === 'organization'} onClick={() => editOrganization({kind:'organization'})}>
              <strong>Organisation</strong><span>Je représente une structure ou un collectif.</span>
            </button>
          </div>
          {orgError('kind')}
        </fieldset>
        <div className="or-field">
          <label htmlFor="or-org-publicName">{organization.kind === 'organization' ? 'Nom de l’organisation' : organization.kind === 'independent' ? 'Nom public de l’organisateur' : 'Nom public'}</label>
          <input id="or-org-publicName" type="text" value={ownName ? effectivePublicName(draft.profile, organization) : organization.publicName} readOnly={ownName} required autoComplete="off"
            placeholder={organization.kind === 'organization' ? 'Ex. Studio Démo' : 'Ex. Alex Events'} aria-invalid={Boolean(orgErrors.publicName)} aria-describedby={described('publicName','or-org-name-hint')}
            onChange={event => editOrganization({publicName:event.target.value})}/>
          <p id="or-org-name-hint" className="or-field-hint">Ce nom sera visible sur tes événements.</p>
          {orgError('publicName')}
          {organization.kind === 'independent' && <label className="or-own-name"><input type="checkbox" checked={organization.useOwnName} onChange={event => editOrganization({useOwnName:event.target.checked})}/> Utiliser mon nom et prénom(s)</label>}
        </div>
        <div className="or-field">
          <label htmlFor="or-org-countryCode">Pays d’activité</label>
          <select id="or-org-countryCode" value={organization.countryCode} required aria-invalid={Boolean(orgErrors.countryCode)} aria-describedby={described('countryCode')}
            onChange={event => editOrganization({countryCode:event.target.value})}>
            <option value="">Sélectionner un pays</option>
            <option value="CI">Côte d’Ivoire</option>
            {countries.map(country => <option key={country.code} value={country.code}>{country.label}</option>)}
          </select>
          {orgError('countryCode')}
        </div>
        <div className="or-field">
          <label htmlFor="or-org-city">Ville principale d’activité</label>
          <input id="or-org-city" type="text" required autoComplete="off" value={organization.city} placeholder={organization.countryCode === 'CI' ? 'Ex. Abidjan' : 'Ex. capitale ou ville d’activité'} aria-invalid={Boolean(orgErrors.city)} aria-describedby={described('city','or-org-city-hint')}
            onChange={event => editOrganization({city:event.target.value})}/>
          <p id="or-org-city-hint" className="or-field-hint">Il s’agit de ta ville d’activité, pas de ton adresse personnelle.</p>
          {orgError('city')}
        </div>
        <p className="or-preview-note">Prévisualisation locale : utilise uniquement des données fictives. Aucun compte n’est créé.</p>
        <div className="or-actions">
          <button type="submit" className="or-continue">Continuer <span aria-hidden="true">→</span></button>
          <button type="button" className="or-secondary or-back" onClick={goBack}>← Précédent</button>
          {navigationError && <p className="or-form-error" role="alert">{navigationError}</p>}
          {orgAttempted && hasErrors(orgErrors) && <p className="or-form-error" role="alert">Vérifie les champs signalés.</p>}
        </div>
      </form>
    </>
  }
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
      {hint === 'or-email-hint' && <p className="or-field-hint" id={hint}>{verifiedForEmail(draft.verification, draft.profile.email) ? 'Adresse e-mail déjà vérifiée dans la simulation.' : 'Ton adresse sera vérifiée à l’étape suivante.'}</p>}
      {error(field)}
    </div>
  )
  return (<>
    {stepper}
    <form className="or-profile-form" noValidate autoComplete="off" onSubmit={submit} aria-labelledby="or-stage-title">
      <div className="or-profile-intro">
        <h2 id="or-stage-title" tabIndex={-1}>Tes informations personnelles</h2>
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
        {navigationError && <p className="or-form-error" role="alert">{navigationError}</p>}
        {otpError && <p className="or-form-error" role="alert">{otpError}</p>}
      </div>
    </form>
  </>)
}
