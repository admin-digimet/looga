import type { RegisterAction, RegisterDraft, RegisterErrors, RegisterState, RegisterTransition } from './types'
import { effectivePublicName, hasErrors, normalizedEmail, publicInitials, validateOrganization, validateProfile, validateSecurity, verifiedForEmail } from './validation'

export function initialRegisterState(): RegisterDraft {
  return {
    kind: 'draft', stage: 'profile',
    profile: { lastName:'', firstNames:'', birthDate:'', email:'', phoneDial:'+225', phoneNational:'' },
    organization: { kind:null, publicName:'', useOwnName:false, countryCode:'CI', city:'' },
    security: { password:'', confirmation:'', termsAccepted:false },
    verification: { status:'unverified' },
  }
}
const success = (state: RegisterState): RegisterTransition => ({state,errors:{}})
const blocked = (state: RegisterState, errors: RegisterErrors): RegisterTransition => ({state,errors})
function profileErrors(state: RegisterDraft, today: string): RegisterErrors {
  const errors = validateProfile(state.profile,today)
  if (!verifiedForEmail(state.verification,state.profile.email)) errors.emailVerification='notVerified'
  return errors
}

/** Pure preview transition; no side effects and no real credentials/session. */
export function transitionRegister(state: RegisterState, action: RegisterAction, today: string): RegisterTransition {
  if (action.type === 'reset') return success(initialRegisterState())
  if (state.kind !== 'draft') return blocked(state,{stage:'wrongStage'})
  switch (action.type) {
    case 'edit-profile': {
      if (state.stage !== 'profile') return blocked(state,{stage:'wrongStage'})
      const profile = {...state.profile,...action.patch}
      const changed = normalizedEmail(profile.email) !== normalizedEmail(state.profile.email)
      return success({...state,profile,verification:changed?{status:'unverified'}:state.verification})
    }
    case 'edit-organization': {
      if (state.stage !== 'organization') return blocked(state,{stage:'wrongStage'})
      const organization = {...state.organization,...action.patch}
      if (organization.kind !== 'independent') organization.useOwnName=false
      if (organization.countryCode !== state.organization.countryCode) organization.city=''
      return success({...state,organization})
    }
    case 'edit-security':
      if (state.stage !== 'security') return blocked(state,{stage:'wrongStage'})
      return success({...state,security:{...state.security,...action.patch}})
    case 'email-challenge': {
      if (state.stage !== 'profile') return blocked(state,{stage:'wrongStage'})
      const errors=validateProfile(state.profile,today)
      if (hasErrors(errors)) return blocked(state,errors)
      const {email,challengeId}=action.challenge
      if (email!==normalizedEmail(state.profile.email)||!challengeId.trim()) return blocked(state,{emailVerification:'staleChallenge'})
      return success({...state,verification:{status:'pending',email,challengeId}})
    }
    case 'email-result': {
      if (state.stage !== 'profile') return blocked(state,{stage:'wrongStage'})
      const result=action.result
      if (result.kind!=='simulation-verified') return blocked(state,{emailVerification:'notVerified'})
      const pending=state.verification
      if (pending.status!=='pending'||pending.challengeId!==result.challengeId||pending.email!==result.email||result.email!==normalizedEmail(state.profile.email)) return blocked(state,{emailVerification:'staleChallenge'})
      return success({...state,verification:{status:'verified',email:result.email,challengeId:result.challengeId}})
    }
    case 'back':
      if (state.stage==='profile') return blocked(state,{stage:'wrongStage'})
      return success({...state,stage:state.stage==='security'?'organization':'profile'})
    case 'continue': {
      if (state.stage==='security') return blocked(state,{stage:'wrongStage'})
      const errors=profileErrors(state,today)
      if (state.stage==='organization') Object.assign(errors,validateOrganization(state.profile,state.organization))
      if (hasErrors(errors)) return blocked(state,errors)
      return success({...state,stage:state.stage==='profile'?'organization':'security'})
    }
    case 'complete-simulation': {
      if (state.stage!=='security') return blocked(state,{stage:'wrongStage'})
      const errors={...profileErrors(state,today),...validateOrganization(state.profile,state.organization),...validateSecurity(state.security)}
      if (hasErrors(errors)) return blocked(state,errors)
      const publicName=effectivePublicName(state.profile,state.organization)
      return success({kind:'simulation-complete',firstName:state.profile.firstNames.trim().split(/\s+/u)[0],publicName,initials:publicInitials(publicName)})
    }
  }
}
