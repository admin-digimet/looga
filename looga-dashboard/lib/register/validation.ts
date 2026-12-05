import { REGISTER_POLICY } from './types'
import type { RegisterErrors, RegisterProfile, RegisterOrganization, RegisterSecurity, EmailVerification } from './types'

const clean = (value: string) => value.trim()
const nonempty = (value: string) => clean(value).length > 0
const length = (value: string) => Array.from(value).length

/** Trim whitespace, normalize only the domain, preserve the local part. */
export function normalizedEmail(value: string): string {
  const email = clean(value)
  const at = email.lastIndexOf('@')
  return at < 0 ? email : email.slice(0, at + 1) + email.slice(at + 1).toLowerCase()
}
export function validEmail(value: string): boolean {
  const email = normalizedEmail(value)
  if (email.length > 254 || !/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(email)) return false
  const [local, domain] = email.split('@')
  return local.length <= 64 && !local.startsWith('.') && !local.endsWith('.') && !local.includes('..')
    && domain.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
}

/** Strict Gregorian date; never let JS normalize impossible dates. */
function dateParts(value: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return null
  const [y, month, d] = m.slice(1).map(Number)
  if (y < 1 || month < 1 || month > 12) return null
  const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  return d >= 1 && d <= days[month - 1] ? [y, month, d] : null
}
/** Caller provides the calendar date. Feb 29 birthdays advance on March 1
 * in non-leap years in this simulation; legal policy must be checked later. */
export function ageOn(birthDate: string, today: string): number | null {
  const birth = dateParts(birthDate), now = dateParts(today)
  if (!birth || !now || birthDate > today) return null
  const [y,m,d] = birth, [ty,tm,td] = now
  return ty-y-(tm<m || (tm===m && td<d) ? 1 : 0)
}

/** Preview format checks only; no carrier lookup or phone ownership claim. */
export function normalizedPhone(dial: string, national: string): string | null {
  if (!/^\+[1-9]\d{0,2}$/.test(dial) || !/^[\d .()-]+$/.test(national)) return null
  const digits = national.replace(/[ .()-]/g,'')
  if (digits.length < 7 || digits.length + dial.length - 1 > 15) return null
  if (dial === '+225' && !/^\d{10}$/.test(digits)) return null
  return dial + digits
}
export function validateProfile(profile: RegisterProfile, today: string): RegisterErrors {
  const errors: RegisterErrors = {}
  if (!nonempty(profile.lastName)) errors.lastName = 'required'
  if (!nonempty(profile.firstNames)) errors.firstNames = 'required'
  const age = ageOn(profile.birthDate, today)
  if (!profile.birthDate) errors.birthDate = 'required'
  else if (age === null) errors.birthDate = 'invalid'
  else if (age < REGISTER_POLICY.minimumAge) errors.birthDate = 'underage'
  if (!nonempty(profile.email)) errors.email = 'required'
  else if (!validEmail(profile.email)) errors.email = 'invalid'
  if (!profile.phoneDial) errors.phoneDial = 'required'
  if (!nonempty(profile.phoneNational)) errors.phoneNational = 'required'
  else if (!normalizedPhone(profile.phoneDial, profile.phoneNational)) errors.phoneNational = 'invalid'
  return errors
}
export function effectivePublicName(profile: RegisterProfile, organization: RegisterOrganization): string {
  return organization.kind === 'independent' && organization.useOwnName
    ? [clean(profile.firstNames),clean(profile.lastName)].filter(Boolean).join(' ')
    : clean(organization.publicName)
}
export function publicInitials(name: string): string {
  return clean(name).split(/\s+/u).filter(Boolean).slice(0,2).map(word=>Array.from(word)[0].toUpperCase()).join('') || 'LO'
}
export function validateOrganization(profile: RegisterProfile, organization: RegisterOrganization): RegisterErrors {
  const errors: RegisterErrors = {}
  if (organization.kind !== 'independent' && organization.kind !== 'organization') errors.kind = 'required'
  if (organization.useOwnName && organization.kind !== 'independent') errors.useOwnName = 'invalid'
  if (!effectivePublicName(profile,organization)) errors.publicName = 'required'
  if (!organization.countryCode) errors.countryCode = 'required'
  else if (!/^[A-Z]{2}$/.test(organization.countryCode)) errors.countryCode = 'invalid'
  if (!nonempty(organization.city)) errors.city = 'required'
  return errors
}
/** Length indicator only; actual compromised-password checks belong to I01.10.13. */
export function passwordLengthStatus(password: string): 'short' | 'minimum' | 'recommended' {
  const n = length(password)
  return n < REGISTER_POLICY.minimumPasswordLength ? 'short' : n < REGISTER_POLICY.recommendedPasswordLength ? 'minimum' : 'recommended'
}
export function validateSecurity(security: RegisterSecurity): RegisterErrors {
  const errors: RegisterErrors = {}
  if (!security.password) errors.password = 'required'
  else if (passwordLengthStatus(security.password) === 'short') errors.password = 'tooShort'
  if (!security.confirmation) errors.confirmation = 'required'
  else if (security.password !== security.confirmation) errors.confirmation = 'mismatch'
  if (security.termsAccepted !== true) errors.termsAccepted = 'notAccepted'
  return errors
}
export function verifiedForEmail(verification: EmailVerification, email: string): boolean {
  return verification.status === 'verified' && validEmail(email) && verification.email === normalizedEmail(email) && verification.challengeId.length > 0
}
export function hasErrors(errors: RegisterErrors): boolean {
  return Object.keys(errors).length > 0
}
