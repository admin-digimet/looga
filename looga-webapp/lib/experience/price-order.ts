// Stable sort preserves the catalogue date order on ties.
export function comparePrice(a: number | null, b: number | null, descending: boolean) {
  if (a === null) return b === null ? 0 : 1;
  if (b === null) return -1;
  return descending ? b - a : a - b;
}
