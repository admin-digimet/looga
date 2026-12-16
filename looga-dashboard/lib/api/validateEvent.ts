import { categoryGroup } from '../../../packages/event-ui/category-catalog'
// Validation serveur des payloads d'événement (création + édition).
// Empêche les données invalides même si le formulaire est contourné (curl/Postman)
// et renvoie un message FR clair plutôt qu'une erreur Postgres brute.

interface TicketTypeInput {
  name?: unknown
  price?: unknown
  stock_total?: unknown
}

interface EventInput {
  title?: unknown
  description?: unknown
  category?: unknown
  event_date?: unknown
  event_time?: unknown
  location_name?: unknown
  location_url?: unknown
  image_url?: unknown
  status?: unknown
  ticket_types?: unknown
}

function isNonEmptyString(v: unknown): boolean {
  return typeof v === 'string' && v.trim().length > 0
}

/** Dates and times are interpreted in Africa/Abidjan (UTC+00:00). */
export function validateEventDateTime(date: unknown, time: unknown): string | null {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return 'Renseigne une date de début valide.'
  }
  const parsed = new Date(date + 'T00:00:00Z')
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date || date.startsWith('0000')) {
    return 'La date de début est invalide.'
  }
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/.test(time)) {
    return 'Renseigne une heure de début valide.'
  }
  return null
}

/**
 * Valide les types de billets. `requireFull` = true à la création (tous les
 * champs requis), false à l'édition partielle (on ne valide que ce qui est fourni).
 */
export function validateTicketTypes(list: unknown, requireFull: boolean): string | null {
  if (list == null && !requireFull) return null
  if (!Array.isArray(list)) return 'Les types de billets sont invalides.'
  if (requireFull && list.length === 0) return 'Ajoute au moins un type de billet.'
  for (const item of list) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return 'Un type de billet est invalide.'
    const raw = item as TicketTypeInput
    if ((requireFull || raw.name !== undefined) && !isNonEmptyString(raw.name)) {
      return 'Chaque type de billet doit avoir un nom.'
    }
    if (requireFull || raw.price !== undefined) {
      if (typeof raw.price !== 'number' || !Number.isFinite(raw.price) || raw.price < 0 || (requireFull && !Number.isSafeInteger(raw.price))) {
        return 'Le prix doit être un montant valide en FCFA, entier à la création.'
      }
    }
    if (requireFull || raw.stock_total !== undefined) {
      if (typeof raw.stock_total !== 'number' || !Number.isSafeInteger(raw.stock_total) || raw.stock_total < 1 || raw.stock_total > 2147483647) {
        return 'La quantité d’un billet doit être un entier positif valide.'
      }
    }
  }
  return null
}

/** Validation complète d'un payload de CRÉATION d'événement. Renvoie un message d'erreur ou null. */
export function validateEventCreate(body: EventInput): string | null {
  if (!body || typeof body !== 'object') return 'Événement invalide.'
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 100) return 'Le titre doit contenir entre 1 et 100 caractères.'
  if (body.status != null && !['draft', 'published', 'cancelled'].includes(String(body.status))) return 'Le statut de publication est invalide.'
  if ((body.status == null || body.status === 'published') && !isNonEmptyString(body.description)) return 'La description est requise pour publier.'
  if (!isNonEmptyString(body.category)) return 'La catégorie est requise.'
  if (!categoryGroup(body.category)) return 'Catégorie inconnue.'
  const dateError = validateEventDateTime(body.event_date, body.event_time)
  if (dateError) return dateError
  if (!isNonEmptyString(body.location_name)) return 'Le lieu de l’événement est requis.'
  if (body.location_url != null && body.location_url !== '') {
    if (typeof body.location_url !== 'string') return 'Le lien de localisation est invalide.'
    try {
      const url = new URL(body.location_url)
      if (url.protocol !== 'https:' || url.username || url.password) return 'Le lien de localisation doit être une URL HTTPS valide.'
    } catch {
      return 'Le lien de localisation est invalide.'
    }
  }
  if ((body.status == null || body.status === 'published') && !isNonEmptyString(body.image_url)) {
    return 'Une image principale est requise pour publier l’événement.'
  }
  return validateTicketTypes(body.ticket_types, true)
}
