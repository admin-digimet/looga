import { parseCoordinates, type Coordinates } from './coordinates'

export const NEARBY_RADII = [5, 10, 25, 50] as const
export type NearbyRadius = typeof NEARBY_RADII[number]
export const DEFAULT_NEARBY_RADIUS: NearbyRadius = 10
const EARTH_RADIUS_KM = 6371.0088
const rad = (degrees: number) => degrees * Math.PI / 180

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = rad(b.latitude - a.latitude)
  const dLon = rad(b.longitude - a.longitude)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(Math.max(0, Math.min(1, h))))
}

type Located = { id: string; latitude?: unknown; longitude?: unknown }
export function nearbyEvents<T extends Located>(events: readonly T[], origin: Coordinates, radius: NearbyRadius = DEFAULT_NEARBY_RADIUS): Array<{event:T;distanceKm:number}> {
  const position = parseCoordinates(origin.latitude, origin.longitude)
  if (!position || !NEARBY_RADII.includes(radius)) return []
  return events.flatMap(event => {
    const point = parseCoordinates(event.latitude, event.longitude)
    if (!point) return []
    const distance = distanceKm(position, point)
    return distance <= radius ? [{event,distanceKm:distance}] : []
  }).sort((a,b) => a.distanceKm - b.distanceKm || (a.event.id < b.event.id ? -1 : a.event.id > b.event.id ? 1 : 0))
}

export function formatDistance(distance: number): string {
  if (!Number.isFinite(distance) || distance < 0) return ''
  if (distance < 0.1) return 'À moins de 100 m'
  if (distance < 1) return Math.round(distance * 1000) + ' m'
  return distance.toFixed(distance < 10 ? 1 : 0).replace('.', ',') + ' km'
}
