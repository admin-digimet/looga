import type { createAdminClient } from '@/lib/supabase/server'

export async function writeLocation(admin: ReturnType<typeof createAdminClient>, actor: string,
  event: {id:string; updated_at:string}, city:string, fields:Record<string,unknown>) {
  const {location_name:name,location_address:address,location_url:url,is_location_secret:secret} = fields
  if (!city || typeof secret !== 'boolean' || typeof name !== 'string' || !name.trim() ||
      name.length > 500 || (address != null && (typeof address !== 'string' || address.length > 1000)) ||
      (url != null && url !== '' && (typeof url !== 'string' || !url.startsWith('https://')))) return 422
  const {error} = await admin.rpc('loc10_set_event_location', {
    p_actor:actor, p_event:event.id, p_expected:event.updated_at, p_secret:secret,
    p_city:city, p_name:name, p_address:address || null, p_url:url || null,
    p_lat:fields.latitude ?? null, p_lng:fields.longitude ?? null,
  })
  if (!error) return 0
  return error.code === '40001' ? 409 : error.code === '42501' ? 403 : error.code === '22023' ? 422 : 500
}
