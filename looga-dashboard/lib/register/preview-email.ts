/** Local demonstration only. Never use as proof of email ownership or server authentication. */
import { REGISTER_POLICY } from './types'
import type { PreviewEmailChallenge, PreviewEmailResult, RegisterPreviewEmailAdapter } from './types'
import { normalizedEmail, validEmail } from './validation'

type Active = { challenge: PreviewEmailChallenge; code: string; issuedAt: number; attempts: number; used: boolean }
export type PreviewEmailSnapshot = { demoCode: string; remaining: number; resendIn: number; attemptsLeft: number }
export function createPreviewEmailAdapter(now: () => number = Date.now): RegisterPreviewEmailAdapter & {
  snapshot(): PreviewEmailSnapshot | null
  cancel(): void
} {
  let active: Active | null = null
  let sequence = 0
  const seconds = (ms: number) => Math.max(0, Math.ceil(ms / 1000))
  function snapshot(): PreviewEmailSnapshot | null {
    if (!active || active.used) return null
    const elapsed = Math.max(0, now() - active.issuedAt)
    return {
      demoCode: active.code,
      remaining: seconds(REGISTER_POLICY.emailCodeLifetimeSeconds * 1000 - elapsed),
      resendIn: seconds(REGISTER_POLICY.emailResendDelaySeconds * 1000 - elapsed),
      attemptsLeft: Math.max(0, REGISTER_POLICY.emailMaxAttemptsPerCode - active.attempts),
    }
  }
  return {
    snapshot,
    cancel() { active = null },
    request(email) {
      email = normalizedEmail(email)
      if (!validEmail(email)) throw new Error('invalid-preview-email')
      if ((snapshot()?.resendIn ?? 0) > 0) throw new Error('preview-rate-limited')
      // Predictable rotating demonstration code, deliberately not a security secret.
      const id = ++sequence
      const challenge = Object.freeze({ email, challengeId: 'preview-' + id })
      active = { challenge, code: String((482619 + id - 1) % 1000000).padStart(6, '0'), issuedAt: now(), attempts: 0, used: false }
      return challenge
    },
    verify(challenge, code): PreviewEmailResult {
      if (!active || active.used || active.challenge.challengeId !== challenge.challengeId || active.challenge.email !== challenge.email)
        return { kind: 'simulation-rejected', reason: 'incorrect' }
      const state = snapshot()!
      if (!state.remaining) return { kind: 'simulation-rejected', reason: 'expired' }
      if (!state.attemptsLeft) return { kind: 'simulation-rejected', reason: 'locked' }
      if (code !== active.code) {
        active.attempts++
        return { kind: 'simulation-rejected', reason: active.attempts >= REGISTER_POLICY.emailMaxAttemptsPerCode ? 'locked' : 'incorrect' }
      }
      active.used = true
      return { kind: 'simulation-verified', ...active.challenge }
    },
  }
}
