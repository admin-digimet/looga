import { CATEGORY_GROUPS } from './category-catalog'
import { CITIES } from './city-catalog'

export const kinds: Record<string, string> = {
  solo: 'Organisateur indépendant',
  company: 'Entreprise',
  association: 'Association',
  group: 'Collectif',
  public: 'Institution publique',
  other: 'Autre',
}
const representative = 'Pièce d’identité du représentant habilité'
export const proofs: Record<string, string[]> = {
  solo: ['Pièce d’identité'],
  company: ['RCCM', representative],
  association: ['Récépissé de déclaration', representative],
  group: ['Pièce d’identité du responsable'],
  public: ['Justificatif officiel de l’institution', 'Habilitation du représentant'],
  other: ['Justificatif adapté après examen par Looga'],
}
export const states: Record<string, string> = {
  none: 'Non vérifié',
  pending: 'En cours de vérification',
  more: 'À compléter',
  verified: 'Vérifié',
  refused: 'Refusé',
  withdrawn: 'Non vérifié',
}
export type Dossier = {
  ref: string
  submitted: string
  changed: string
  validated?: string
  reason?: string
  kind: string
  state: string
  revision: number
  count: number
  steps: { action: string; date: string; reason?: string }[]
}
export type Profile = {
  id: string
  version: string | null
  name: string
  description: string
  kind: string
  sectors: string[]
  city: string
  logo: string | null
  cover: string | null
  links: Record<string, string>
  requests: Dossier[]
}
export const networks = [
  'Site internet',
  'Instagram',
  'Facebook',
  'TikTok',
  'YouTube',
  'WhatsApp professionnel',
]
const hosts = ['', 'instagram.com', 'facebook.com', 'tiktok.com', 'youtube.com']
export function link(key: string, s: string) {
  const i = networks.indexOf(key)
  if (i < 0 || typeof s !== 'string' || s.length > 500) return null
  s = s.trim()
  if (i === 5) {
    const number = s.replace(/[ .-]/g, '').replace(/^\+225/, '')
    return /^\d{10}$/.test(number) ? '+225' + number : null
  }
  if (
    (s.includes(':') && !s.toLowerCase().startsWith('https://')) ||
    !s ||
    /[\s<>\\]/.test(s) ||
    s.startsWith('//')
  )
    return null
  try {
    const u = new URL(/^https:\/\//i.test(s) ? s : 'https://' + s)
    if (
      u.username ||
      u.password ||
      u.port ||
      !/^([\w-]+\.)+[a-z]{2,}$/i.test(u.hostname) ||
      /^[a-z]+:(?!\/\/)/i.test(s) ||
      /^http:\/\//i.test(s)
    )
      return null
    if (i && (![hosts[i], 'www.' + hosts[i]].includes(u.hostname) || u.pathname === '/')) return null
    return u.href
  } catch {
    return null
  }
}
export function fields(action: string, p: Profile) {
  if (action === 'identity') {
    const name = p.name.trim().replace(/\s+/g, ' ')
    if (
      name.length < 2 ||
      name.length > 120 ||
      p.description.length > 500 ||
      /[<>\u0000]/.test(name + p.description) ||
      (p.kind !== '' && !Object.hasOwn(kinds, p.kind)) ||
      !Array.isArray(p.sectors) ||
      p.sectors.length > 4 ||
      !p.sectors.every((v) => CATEGORY_GROUPS.some((g) => g.value === v))
    )
      return null
    return {
      name,
      description: p.description.trim(),
      kind: p.kind || null,
      sectors: [...new Set(p.sectors)],
    }
  }
  if (action === 'location') return CITIES.includes(p.city) ? { city: p.city } : null
  if (action === 'links') {
    const links: Record<string, string> = {}
    for (const [key, value] of Object.entries(p.links)) {
      if (!value.trim()) continue
      const url = link(key, value)
      if (!url) return null
      links[key] = url
    }
    return { links }
  }
  return null
}
export function completion(p: Profile) {
  const valid = p.name.trim().length >= 2 && p.name.trim().length <= 120 && !/[<>]/.test(p.name)
  return [
    ['Nom public', !!valid, 0],
    ['Logo', !!p.logo && (p.logo.startsWith('https://') || p.logo.startsWith('/')), 1],
    ['Type d’organisateur', Object.hasOwn(kinds, p.kind), 0],
    ['Pays et ville', CITIES.includes(p.city), 2],
    [
      'Description',
      !!p.description.trim() && !/[<>]/.test(p.description) && p.description.length <= 500,
      0,
    ],
  ] as const
}
