export type Coordinates = { latitude: number; longitude: number }
export function parseCoordinates(latitude: unknown, longitude: unknown): Coordinates | null {
  const parse = (v: unknown): number => typeof v === 'number' ? v : typeof v === 'string' && /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v.trim()) ? Number(v) : NaN
  const lat = parse(latitude), lon = parse(longitude)
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {latitude:lat,longitude:lon} : null
}
export function coordinateWrite(latitude: unknown, longitude: unknown): {ok:true;fields:{latitude:number|null;longitude:number|null}} | {ok:false} {
  if (latitude === null && longitude === null) return {ok:true,fields:{latitude:null,longitude:null}}
  const pair = parseCoordinates(latitude,longitude)
  return pair ? {ok:true,fields:pair} : {ok:false}
}
