import { type NextRequest } from 'next/server'
import { reply } from '@/lib/team-server'
import { personalContext, identityClient, recent, sms, mail, type Context } from '@/lib/personal-server'
import { names, validEmail, phoneNumber, passwordChecks } from '@/lib/dashboard/personal'
import { prepare } from '@/lib/org07-media'
const fail = (error: string, status = 422) => reply({ error }, status)
const unavailable = () => fail('Action indisponible. Actualise la page avant de réessayer.', 503)
const invalid = () => fail('Vérifie les champs renseignés.')
async function save(ctx: Context, f: FormData) {
  const { saved, storage, path, profile } = ctx
  const previousPhoto = saved.photo
  if (String(saved.revision) !== f.get('revision'))
    return fail('Profil modifié ailleurs. Actualise avant de réessayer.', 409)
  const input: Record<string, unknown> = { revision: saved.revision }
  if (f.has('family') || f.has('given') || f.has('birth')) {
    const values = names(
      String(f.get('family') || ''),
      String(f.get('given') || ''),
      String(f.get('birth') || ''),
    )
    if (!values) return invalid()
    Object.assign(input, values)
  }
  const file = f.get('photo')
  let uploaded = ''
  if (file === 'remove') input.photo = null
  else if (file instanceof File) {
    const result = await prepare(file, 'logo', Number(f.get('crop') ?? 50)).catch(() => null)
    if (!result)
      return fail('Image invalide ou trop grande. Choisis un JPEG, PNG ou WebP de 5 Mo maximum.')
    const key = crypto.randomUUID()
    uploaded = path(key)
    const { error } = await storage.upload(uploaded, result.bytes, {
      contentType: 'image/webp',
      upsert: false,
    })
    if (error) return unavailable()
    input.photo = key
  } else if (file !== null) return invalid()
  if (Object.keys(input).length === 1) return invalid()
  const { data, error } = await profile('save', input)
  if (error || !data) {
    if (uploaded && /^[A-Z0-9]{5}$/.test(error?.code || '')) await storage.remove([uploaded])
    return fail('Modification refusée. Vérifie les champs et la version du profil.', 409)
  }
  if (previousPhoto && previousPhoto !== data.photo)
    await storage.remove([path(previousPhoto)]).catch(() => {})
  return reply({ profile: data })
}
const allowed: Record<string, string[]> = {
  save: ['revision', 'family', 'given', 'birth', 'photo', 'crop'],
  contact: ['revision','number'],
  devices: [],
  review: [],
  identity: [],
  password: ['current', 'code', 'password', 'confirmation'],
  email: ['current', 'code', 'address'],
  phone: ['current', 'code', 'number'],
  resend: ['current', 'code'],
  verify: ['token'],
  revoke: ['current', 'code'],
  retryPhone: ['current', 'code'],
}
export async function POST(req: NextRequest) {
  if (req.headers.get('origin') !== req.nextUrl.origin || req.headers.get('x-acc01') !== '1')
    return fail('Accès refusé.', 403)
  const length = Number(req.headers.get('content-length'))
  if (!length || length > 5300000) return invalid()
  try {
    const ctx = await personalContext()
    if (!ctx) return fail('Session expirée ou accès refusé.', 403)
    const { user, db, security, profile } = ctx
    const f = await req.formData()
    const v = (k: string) => String(f.get(k) || '')
    const op = v('action')
    if (op === 'delete') return fail('La suppression définitive est fermée.', 403)
    if (
      !Object.hasOwn(allowed, op) ||
      [...f.keys()].some((k) => (k !== 'action' && !allowed[op].includes(k)) || f.getAll(k).length !== 1)
    )
      return invalid()
    if (op === 'save') return await save(ctx, f)
    if (op === 'contact') {
      const number = phoneNumber(v('number'))
      if (!number) return invalid()
      if (String(ctx.saved.revision) !== v('revision')) return fail('Profil modifié ailleurs. Actualise la page.',409)
      const {data,error} = await ctx.contact(ctx.saved.revision,number)
      if (error || !data?.revision) return fail('Enregistrement impossible. Actualise ton profil et réessaie.',409)
      return reply({profile:data,number})
    }
    if (op === 'devices') {
      const { data, error } = await security('devices')
      return !error && Array.isArray(data) ? reply({ devices: data }) : unavailable()
    }
    if ((await profile('limit')).data !== true)
      return fail('Patiente avant de réessayer. Cinq tentatives maximum par quart d’heure.', 429)
    if (op === 'review') {
      const { data, error } = await security('review')
      return !error && Array.isArray(data)
        ? reply({ reasons: [...data, 'policy'], eligible: false })
        : unavailable()
    }
    if (['phone', 'verify', 'retryPhone'].includes(op) && !sms)
      return fail('Le service de confirmation par SMS est indisponible.', 403)
    if (['email', 'resend', 'identity'].includes(op) && !mail)
      return fail('La confirmation par e-mail est indisponible.', 403)
    const denied = () =>
      fail('Vérification impossible. Vérifie tes informations ou réessaie plus tard.', 403)
    if (op === 'identity') {
      if (!user.email || !user.email_confirmed_at || user.app_metadata?.auth01_email_unverified || (await security(op)).error) return denied()
      const result = await identityClient().auth.signInWithOtp({
        email: user.email,
        options: { shouldCreateUser: false },
      })
      return result.error
        ? denied()
        : reply({ message: 'Consulte ton e-mail et saisis le code reçu si disponible.' })
    }
    if (op === 'verify') {
      if (!user.new_phone || !/^\d{6,10}$/.test(v('token')) || (await security(op)).error)
        return invalid()
      const result = await db.auth.verifyOtp({
        type: 'phone_change',
        phone: user.new_phone,
        token: v('token'),
      })
      if (
        result.error ||
        result.data.user?.id !== user.id ||
        !result.data.user.phone_confirmed_at ||
        result.data.user.phone !== user.new_phone
      )
        return fail('Code incorrect ou expiré. Vérifie le numéro en attente.')
      return reply({ message: 'Numéro confirmé.' })
    }
    if (
      op === 'password' &&
      (!passwordChecks(v('password')).every(Boolean) ||
        v('password') !== v('confirmation') ||
        v('current') === v('password'))
    )
      return invalid()
    if (op === 'email' && !validEmail(v('address').trim())) return invalid()
    if (op === 'phone' && !phoneNumber(v('number'))) return invalid()
    if (!mail && v('code')) return invalid()
    if (!(await recent(ctx, v('current'), v('code')))) {
      await security('refused')
      return denied()
    }
    if ((await security(op === 'retryPhone' ? 'resend' : op)).error) return unavailable()
    if (op === 'password' || op === 'revoke') {
      if (op === 'password') {
        const { error } = await db.auth.updateUser({
          password: v('password'),
          ...(v('current') ? { current_password: v('current') } : {}),
        })
        if (error) return fail('Mot de passe refusé. Vérifie les critères et ton identité.')
      }
      const { error } = await db.auth.signOut({ scope: 'others' })
      if (error)
        return fail(
          op === 'password'
            ? 'Mot de passe changé. Déconnexion des autres appareils à reprendre.'
            : 'Déconnexion non confirmée.',
          503,
        )
      if(['https://qkmfnrwqjmecpkgbjfjk.supabase.co', 'https://pqecuknwvwgdjjemfyjk.supabase.co'].includes(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')){
        try{await ctx.revoked()}catch{/* Auth already confirmed */}
      }
      return reply({
        message:
          op === 'password'
            ? 'Mot de passe modifié. Les autres sessions ne peuvent plus être renouvelées.'
            : 'Les autres appareils devront se reconnecter à la fin de leur session.',
      })
    }
    const options = { emailRedirectTo: req.nextUrl.origin + '/auth/callback?next=/auth/personal' }
    const pending = () =>
      reply({
        message:
          'Si la demande est acceptée, termine les confirmations requises. Actualise ensuite ton compte.',
      })
    if (op === 'email' || op === 'resend') {
      const result =
        op === 'email'
          ? await db.auth.updateUser({ email: v('address').trim() }, options)
          : user.new_email
            ? await db.auth.resend({ type: 'email_change', email: user.new_email, options })
            : user.email && !user.email_confirmed_at
              ? await db.auth.resend({ type: 'signup', email: user.email, options })
              : null
      if (!result) return invalid()
      return result.error && result.error.code !== 'email_exists'
        ? fail('Demande non confirmée. Vérifie tes informations ou réessaie plus tard.')
        : pending()
    }
    const result =
      op === 'phone'
        ? await db.auth.updateUser({ phone: phoneNumber(v('number'))! })
        : user.new_phone
          ? await db.auth.resend({ type: 'phone_change', phone: user.new_phone })
          : null
    return result && !result.error ? pending() : denied()
  } catch {
    return unavailable()
  }
}
