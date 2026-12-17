import { names, phoneNumber, passwordChecks } from '../dashboard/personal'
import { ageOn, validEmail } from './validation'
import { kinds } from '../../../packages/event-ui/org07'
import { CITIES } from '../../../packages/event-ui/city-catalog'

export const empty = {
  family: '',
  given: '',
  birth: '',
  phone: '+225',
  email: '',
  brand: '',
  kind: '',
  country: 'CI',
  city: '',
  password: '',
  confirm: '',
  consent: '',
}
export type Draft = typeof empty
export type Documents = {
  terms: string
  privacy: string
  termsUrl: string
  privacyUrl: string
}
export function documents(): Documents | null {
  const {
    AUTH01_TERMS_VERSION: terms,
    AUTH01_PRIVACY_VERSION: privacy,
    AUTH01_TERMS_URL: termsUrl,
    AUTH01_PRIVACY_URL: privacyUrl,
  } = process.env
  if (!terms && !privacy && !termsUrl && !privacyUrl) return null
  if (
    !terms?.trim() ||
    !privacy?.trim() ||
    !termsUrl ||
    !privacyUrl ||
    [termsUrl, privacyUrl].some((u) => new URL(u).protocol !== 'https:')
  )
    throw Error('Documents indisponibles')
  return { terms, privacy, termsUrl, privacyUrl }
}
export function checks(s: string) {
  return [
    Array.from(s).length >= 8 && s.length <= 128,
    ...passwordChecks(s).slice(1),
  ]
}
export function issue(x: Draft, step: number, docs: Documents | null) {
  if (step === 0) {
    if (!names(x.family, x.given, '')) return 'Indique ton nom et tes prénoms.'
    const age = ageOn(x.birth, new Date().toISOString().slice(0, 10))
    if (age === null || age < 0) return 'Vérifie ta date de naissance.'
    if (age < 18) return 'Tu dois avoir au moins 18 ans pour créer un compte.'
    if (!validEmail(x.email) || /[<>\x00-\x1f]/.test(x.email))
      return 'Vérifie ton adresse e-mail.'
    if (!phoneNumber(x.phone))
      return 'Vérifie le numéro. Pour +225, saisis dix chiffres après l’indicatif.'
  } else if (step === 1) {
    if (
      x.brand.trim().length < 2 ||
      x.brand.trim().length > 100 ||
      /[<>\x00-\x1f]/.test(x.brand)
    )
      return 'Indique un nom public de 2 à 100 caractères.'
    if (!Object.hasOwn(kinds, x.kind)) return 'Choisis ton type d’organisateur.'
    if (x.country !== 'CI' || !CITIES.includes(x.city))
      return 'Choisis un pays et une ville du catalogue.'
  } else {
    if (!checks(x.password).every(Boolean))
      return 'Respecte les cinq critères du mot de passe.'
    if (x.password !== x.confirm)
      return 'Les mots de passe ne correspondent pas.'
    if (docs && x.consent !== JSON.stringify([docs.terms, docs.privacy]))
      return 'Lis et accepte les documents en vigueur.'
  }
  return ''
}
export function parse(raw: unknown, docs: Documents | null) {
  if (
    !raw ||
    typeof raw !== 'object' ||
    Array.isArray(raw) ||
    Object.keys(raw).some((k) => !Object.hasOwn(empty, k))
  )
    return null
  const x = raw as Draft
  if (
    Object.keys(empty).some((k) => typeof x[k as keyof Draft] !== 'string') ||
    [0, 1, 2].some((s) => issue(x, s, docs))
  )
    return null
  return {
    email: x.email.trim().toLowerCase(),
    password: x.password,
    profile: {
      ...names(x.family, x.given, x.birth),
      phone: phoneNumber(x.phone),
      brand: x.brand.trim(),
      kind: x.kind,
      city: x.city,
      country: x.country,
      terms: docs?.terms,
      privacy: docs?.privacy,
    },
  }
}
