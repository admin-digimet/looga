// bcrypt accepts at most 72 bytes.
export function strongPassword(p: unknown): p is string {
  return (
    typeof p === 'string' &&
    p.length >= 8 &&
    new TextEncoder().encode(p).length <= 72 &&
    /[a-z]/.test(p) &&
    /[A-Z]/.test(p) &&
    /[0-9]/.test(p) &&
    /[^a-zA-Z0-9\s]/.test(p) &&
    !/[\x00-\x1f]/.test(p)
  )
}
