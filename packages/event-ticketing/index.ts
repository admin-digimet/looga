export type TicketStyle = 'standard' | 'early' | 'vip' | 'free' | 'custom'
export type TicketAccess = 'classic' | 'day' | 'custom' | 'full' | 'occurrence'
export type TicketConfig = {
  style: TicketStyle
  benefits: string[]
  conditions: string
  saleStart: string | null
  saleEnd: string | null
  purchaseLimit: number
  access: TicketAccess
  days: string[]
  entry: 'single' | 'multiple'
  suspended: boolean
}
export type TicketCapacity = { global: number | null; daily: Record<string, number>; purchaseLimit: number }
export type OfferState = 'available' | 'low' | 'sold' | 'soon' | 'closed' | 'suspended'
export type TicketOffer = {
  id: string
  name: string
  description?: string | null
  price: number
  config: TicketConfig
  state: OfferState
  maxPerOrder: number
}
export const defaultTicketConfig = (): TicketConfig => ({
  style: 'standard', benefits: [], conditions: '', saleStart: null, saleEnd: null,
  purchaseLimit: 10, access: 'classic', days: [], entry: 'single', suspended: false,
})
export const defaultTicketCapacity = (): TicketCapacity => ({ global: null, daily: {}, purchaseLimit: 10 })
export const accessSupported = (c: TicketConfig) => c.access === 'classic' && c.entry === 'single'
export const canBuyOffer = (o: TicketOffer) => (o.state === 'available' || o.state === 'low') && o.maxPerOrder > 0
export const unitFees = (price: number) => {
  if (!Number.isSafeInteger(price) || price < 0 || price > 2147483647) throw new RangeError('Prix invalide')
  return { buyer: Math.round(price * 0.02), organizer: Math.round(price * 0.08) }
}
export function validateTicketConfig(c: TicketConfig, price: number): string | null {
  if (!Number.isSafeInteger(price) || price < 0 || price > 2105376124) return 'Prix entier en FCFA invalide.'
  if (!c || !['standard','early','vip','free','custom'].includes(c.style) ||
    !['classic','day','custom','full','occurrence'].includes(c.access) ||
    !['single','multiple'].includes(c.entry) || typeof c.suspended !== 'boolean' ||
    !Number.isInteger(c.purchaseLimit) || c.purchaseLimit < 1 || c.purchaseLimit > 100)
    return 'Configuration du billet invalide.'
  if (c.style === 'free' && price !== 0) return 'Un billet gratuit doit avoir un prix nul.'
  if (!Array.isArray(c.benefits) || c.benefits.length > 10 ||
    c.benefits.some(b => typeof b !== 'string' || !b.trim() || b.trim().length > 100))
    return 'Indique au maximum dix avantages de cent caractères.'
  if (typeof c.conditions !== 'string' || c.conditions.length > 1000) return 'Conditions trop longues.'
  if (!Array.isArray(c.days) || c.days.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d)) ||
    new Set(c.days).size !== c.days.length ||
    (c.access === 'day' && c.days.length !== 1) || (c.access === 'custom' && c.days.length < 2) ||
    (['classic','full','occurrence'].includes(c.access) && c.days.length !== 0)) return 'Journées invalides.'
  const start = c.saleStart === null ? null : Date.parse(c.saleStart)
  const end = c.saleEnd === null ? null : Date.parse(c.saleEnd)
  if ((start !== null && !Number.isFinite(start)) || (end !== null && !Number.isFinite(end)) ||
    (start !== null && end !== null && start >= end)) return 'Période de vente invalide.'
  return null
}
export function validateCapacity(c: TicketCapacity): string | null {
  const positive = (n: unknown) => Number.isSafeInteger(n) && Number(n) > 0 && Number(n) <= 999999999
  if (!c || !Number.isInteger(c.purchaseLimit) || c.purchaseLimit < 1 || c.purchaseLimit > 100 ||
    (c.global !== null && !positive(c.global)) || !c.daily || typeof c.daily !== 'object' ||
    Array.isArray(c.daily) || Object.entries(c.daily).some(([day, n]) => !/^\d{4}-\d{2}-\d{2}$/.test(day) || !positive(n)))
    return 'Capacités ou limite de commande invalides.'
  return null
}
export function quoteLocally(lines: { price: number; quantity: number }[]) {
  return lines.reduce((sum, line) => {
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1 || line.quantity > 100) throw new RangeError('Quantité invalide')
    const fees = unitFees(line.price)
    return { base: sum.base + line.price * line.quantity, buyerFee: sum.buyerFee + fees.buyer * line.quantity,
      commission: sum.commission + fees.organizer * line.quantity,
      total: sum.total + (line.price + fees.buyer) * line.quantity,
      organizerNet: sum.organizerNet + (line.price - fees.organizer) * line.quantity }
  }, { base: 0, buyerFee: 0, commission: 0, total: 0, organizerNet: 0 })
}
