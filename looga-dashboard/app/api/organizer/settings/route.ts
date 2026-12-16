import type { NextRequest } from 'next/server'
import { guarded, reply, deny, uuid } from '@/lib/team-server'
import { createAdminClient } from '@/lib/supabase/server'
import { lab, prepare } from '@/lib/org07-media'
import { fields, proofs, type Profile } from '../../../../../../packages/event-ui/org07'
export function POST(req: NextRequest) {
  return guarded(req, async ({ actor }) => {
    if (
      actor.org.is_suspended !== false ||
      req.headers.get('origin') !== req.nextUrl.origin ||
      req.headers.get('x-org07') !== '1'
    )
      deny(403)
    if (!(Number(req.headers.get('content-length')) <= 10600000) || !req.headers.get('content-length'))
      deny(422)
    const form = await req.formData(),
      op = String(form.get('action')),
      id = actor.org.id
    const db = createAdminClient()
    const call = (action: string, input: object) =>
      db.rpc('org07_manage', { p_actor: actor.uid, p_action: action, p_input: { ...input, id } })
    if (op === 'file') {
      const { data, error } = await call(op, { ref: form.get('ref'), index: Number(form.get('index')) })
      if (error || typeof data !== 'string' || !data.startsWith(id + '/')) deny(403)
      const signed = await db.storage.from('org07-proof').createSignedUrl(data, 45, { download: true })
      if (!signed.data) deny(503)
      return reply({ url: signed.data.signedUrl })
    }
    const { data, error } = await call('read', {})
    if (error || !data) deny(403)
    const saved: Profile = data
    if (String(saved.version) !== form.get('version')) deny(409)
    const proof = op === 'submit' || op === 'more'
    const bucket = db.storage.from(proof ? 'org07-proof' : 'org07-brand')
    const uploads: { slot: string; content: Awaited<ReturnType<typeof prepare>> }[] = []
    const input: Record<string, unknown> = { version: saved.version }
    try {
      if (proof) {
        if (!lab || !proofs[saved.kind] || form.get('certified') !== 'yes') deny(403)
        Object.assign(input, {
          kind: saved.kind,
          certified: true,
          ref: form.get('ref'),
          revision: Number(form.get('revision')),
        })
        for (const [i] of proofs[saved.kind].entries())
          uploads.push({ slot: 'proof', content: await prepare(form.get('doc' + i) as File, 'proof') })
      } else if (op === 'brand') {
        for (const slot of ['logo', 'cover']) {
          const file = form.get(slot)
          if (file === 'remove') input[slot] = null
          else if (file instanceof File)
            uploads.push({ slot, content: await prepare(file, slot, Number(form.get(slot + 'Crop'))) })
        }
        if (!uploads.length && Object.keys(input).length === 1) deny(422)
      } else {
        const changes = fields(op, JSON.parse(String(form.get('value'))))
        if (!changes) deny(422)
        Object.assign(input, changes, {
          legal: form.get('legal') === 'yes',
          confirm: form.get('confirm') === 'yes',
        })
      }
    } catch {
      return reply({ error: 'Vérifie les champs et les fichiers sélectionnés.' }, 422)
    }
    const paths: string[] = []
    for (const { slot, content } of uploads) {
      const path = id + '/' + crypto.randomUUID() + '.' + content.ext
      const upload = await bucket.upload(path, content.bytes, {
        contentType: content.type,
        upsert: false,
      })
      if (upload.error) {
        if (paths.length) await bucket.remove(paths)
        deny(503)
      }
      paths.push(path)
      if (!proof) input[slot] = bucket.getPublicUrl(path).data.publicUrl
    }
    if (proof) input.files = paths
    const updated = await call(op, input)
    if (updated.error || !updated.data) {
      if (paths.length && /^[A-Z0-9]{5}$/.test(updated.error?.code || '')) await bucket.remove(paths)
      deny(409)
    }
    if (op === 'brand') {
      const prefix = bucket.getPublicUrl(id + '/').data.publicUrl
      for (const slot of ['logo', 'cover'] as const) {
        const old = saved[slot]
        if (
          slot in input &&
          old?.startsWith(prefix) &&
          uuid(old.slice(prefix.length, -5)) &&
          old.endsWith('.webp') &&
          ![updated.data.logo, updated.data.cover].includes(old)
        ) {
          await bucket.remove([id + '/' + old.slice(prefix.length)]).catch(() => {})
        }
      }
    }
    return reply(updated.data)
  })
}
