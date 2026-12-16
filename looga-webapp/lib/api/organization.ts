import { SUPABASE_URL, SUPABASE_ANON_KEY as key } from '@/lib/constants'
import type { Profile } from '../../../packages/event-ui/org07'
export type PublicOrg = Pick<
  Profile,
  'name' | 'id' | 'logo' | 'description' | 'city' | 'cover' | 'sectors' | 'links'
> & { verified: boolean }
export async function readPublic(path: string, body?: string) {
  const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body,
    cache: 'no-store',
  })
  if (!res.ok) throw Error('Profil indisponible')
  return res.json()
}
export async function organization(id: string): Promise<PublicOrg | null> {
  if (!/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) return null
  return readPublic('rpc/org07_public', JSON.stringify({ p_id: id }))
}
