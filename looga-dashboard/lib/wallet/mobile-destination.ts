import { phoneNumber } from '../dashboard/personal'

// Capture a value, never a live reference to a mutable phone book.
export function mobileSnapshot(value: unknown) {
  const phone = typeof value === 'string' ? phoneNumber(value) : null
  if (!phone || value !== phone) return null
  return Object.freeze({ channel: 'mobile_money', phone })
}
