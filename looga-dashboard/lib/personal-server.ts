import { createClient, createAdminClient } from '@/lib/supabase/server'
import { createClient as isolated } from '@supabase/supabase-js'
import { uuid } from '@/lib/team-server'
import type { Personal } from '@/lib/dashboard/personal'
// MSG01 is deferred for every deployment, including Preview.
export const sms = false
export const mail = false
export async function personalContext() {
  const db = await createClient()
  const {
    data: { user },
  } = await db.auth.getUser()
  if (!user) return null
  const { data } = await db.auth.getClaims()
  const sid = data?.claims.session_id
  if (data?.claims.sub !== user.id || !uuid(sid)) return null
  const admin = createAdminClient(),
    args = { p_actor: user.id, p_session: sid }
  const profile = (action: string, input: object = {}) =>
    admin.rpc('acc01_personal', { ...args, p_action: action, p_values: input })
  const security = (action: string) => admin.rpc('acc01_security', { ...args, p_action: action })
  const { data: record, error } = await profile('read')
  if (!record || error) return null
  const saved: Personal = record
  return {
    db,
    user,
    saved,
    profile,
    security,
    contact: (revision:string|null=null, phone:string|null=null) =>
      admin.rpc('cor_v2_contact', {...args,p_revision:revision,p_phone:phone}),
    revoked:()=>admin.rpc('org08_revoked',args),
    storage: admin.storage.from('acc01-photos'),
    path: (key: string) => user.id + '/' + key + '.webp',
  }
}
export type Context = NonNullable<Awaited<ReturnType<typeof personalContext>>>
export function identityClient() {
  return isolated(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
}
export async function recent({ user }: Context, password: string, code: string) {
  const temp = identityClient()
  const email = user.email_confirmed_at && user.email
  const phone = user.phone_confirmed_at && user.phone
  if (!email && !phone) return false
  try {
    const login =
      code && email && mail
        ? await temp.auth.verifyOtp({ email, token: code, type: 'email' })
        : password
          ? await temp.auth.signInWithPassword(email ? { email, password } : { phone: phone!, password })
          : null
    return !!login?.data.session && !login.error && login.data.user?.id === user.id
  } finally {
    await temp.auth.signOut({ scope: 'local' })
  }
}
