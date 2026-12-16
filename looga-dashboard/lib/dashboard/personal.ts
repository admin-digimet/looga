export type Personal = {
  family: string
  given: string
  birth: string
  name: string
  revision: string | null
  photo: string | null
  override: boolean
}
export const passwordChecks = (s: string) => [
  s.length >= 12 && s.length <= 128,
  /[A-Z]/.test(s),
  /[a-z]/.test(s),
  /[0-9]/.test(s),
  /[^\p{L}\p{N}\s]/u.test(s),
]
export function names(family: string, given: string, birth: string) {
  const tidy = (s: string) => s.trim().replace(/ +/g, ' ')
  family = tidy(family)
  given = tidy(given)
  if (
    !family ||
    !given ||
    family.length > 80 ||
    given.length > 100 ||
    /[<>\u0000-\u001f]/.test(family + given) ||
    ![family, given].every((v) => /\p{L}/u.test(v))
  )
    return null
  if (birth) {
    const d = new Date(birth + 'T00:00:00Z')
    if (
      !/^\d{4}-\d\d-\d\d$/.test(birth) ||
      birth.startsWith('0000') ||
      !Number.isFinite(d.valueOf()) ||
      d.toISOString().slice(0, 10) !== birth ||
      birth > new Date().toISOString().slice(0, 10)
    )
      return null
  }
  return { family, given, birth: birth || null }
}
export function phoneNumber(value: string) {
  const n = value.replace(/[ .()-]/g, '')
  if (/^\d{10}$/.test(n)) return '+225' + n
  if (n.startsWith('+225')) return /^\+225\d{10}$/.test(n) ? n : null
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null
}
export const validEmail = (v: string) => v.length <= 254 && /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(v)
