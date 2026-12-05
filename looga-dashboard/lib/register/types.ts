/** I01.10.03 — in-memory preview contracts only. Not an API or database schema. */
export type RegisterStage = 'profile' | 'organization' | 'security'
export type OrganizerKind = 'independent' | 'organization'

export interface RegisterProfile {
  lastName: string
  firstNames: string
  birthDate: string
  email: string
  phoneDial: string
  phoneNational: string
}

export interface RegisterOrganization {
  kind: OrganizerKind | null
  publicName: string
  useOwnName: boolean
  countryCode: string
  city: string
}

export interface RegisterSecurity {
  password: string
  confirmation: string
  termsAccepted: boolean
}

export type EmailVerification =
  | { status: 'unverified' }
  | { status: 'pending'; email: string; challengeId: string }
  | { status: 'verified'; email: string; challengeId: string }

export interface RegisterDraft {
  kind: 'draft'
  stage: RegisterStage
  profile: RegisterProfile
  organization: RegisterOrganization
  security: RegisterSecurity
  verification: EmailVerification
}

export interface RegisterPreviewComplete {
  kind: 'simulation-complete'
  firstName: string
  publicName: string
  initials: string
  // No credentials, email, telephone, DOB, token, or real account identifier.
}

export type RegisterState = RegisterDraft | RegisterPreviewComplete
export type RegisterField =
  | keyof RegisterProfile | keyof RegisterOrganization | keyof RegisterSecurity
  | 'emailVerification' | 'stage'
export type RegisterIssue = 'required' | 'invalid' | 'underage' | 'tooShort'
  | 'mismatch' | 'notAccepted' | 'notVerified' | 'wrongStage' | 'staleChallenge'
export type RegisterErrors = Partial<Record<RegisterField, RegisterIssue>>

/** A future preview adapter implements this contract in I01.10.06.
 * A verified result is a simulation event, not proof of real email ownership. */
export interface PreviewEmailChallenge {
  readonly email: string
  readonly challengeId: string
}
export type PreviewEmailResult =
  | ({ kind: 'simulation-verified' } & PreviewEmailChallenge)
  | { kind: 'simulation-rejected'; reason: 'incorrect' | 'expired' | 'locked' | 'rateLimited' }
export interface RegisterPreviewEmailAdapter {
  request(email: string): PreviewEmailChallenge
  verify(challenge: PreviewEmailChallenge, code: string): PreviewEmailResult
}
export const REGISTER_POLICY = Object.freeze({
  minimumAge: 18,
  minimumPasswordLength: 12,
  recommendedPasswordLength: 16,
  emailCodeDigits: 6,
  emailCodeLifetimeSeconds: 600,
  emailResendDelaySeconds: 60,
  emailMaxAttemptsPerCode: 5,
} as const)

export type RegisterAction =
  | { type: 'edit-profile'; patch: Partial<RegisterProfile> }
  | { type: 'edit-organization'; patch: Partial<RegisterOrganization> }
  | { type: 'edit-security'; patch: Partial<RegisterSecurity> }
  | { type: 'email-challenge'; challenge: PreviewEmailChallenge }
  | { type: 'email-result'; result: PreviewEmailResult }
  | { type: 'back' }
  | { type: 'continue' }
  | { type: 'complete-simulation' }
  | { type: 'reset' }

export interface RegisterTransition {
  state: RegisterState
  errors: RegisterErrors
}
