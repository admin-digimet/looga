import sharp from 'sharp'
import { createHash } from 'node:crypto'
export const lab =
  process.env.NODE_ENV === 'development' &&
  !process.env.VERCEL &&
  process.env.ORG07_LAB === 'synthetic' &&
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL || '')
const samples: Record<string, [string, string]> = {
  a895df48c4c30a570c17e621364a4fdb1f89707609362c00ab9a6e2c29220102: ['jpg', 'image/jpeg'],
  '3e3e6750930a02415e98f6c9fd78ed3918f4b2344ddbe9aaec8c855531986300': ['pdf', 'application/pdf'],
  '074be590e128048516e5830fc6df39882da061d838dc8b285fe36b59c9af4f14': ['png', 'image/png'],
}
export async function prepare(file: File, slot: string, position = 50) {
  if (!file.size || file.size > 5242880 || !Number.isFinite(position) || position < 0 || position > 100)
    throw Error()
  const bytes = Buffer.from(await file.arrayBuffer())
  if (slot === 'proof') {
    const [ext, type] = samples[createHash('sha256').update(bytes).digest('hex')] || []
    if (!lab || !ext || file.type !== type) throw Error()
    return { bytes, ext, type }
  }
  const image = sharp(bytes, { limitInputPixels: 24000000, failOn: 'warning' })
  const m = await image.metadata()
  if (
    !['jpeg', 'png', 'webp'].includes(m.format) ||
    file.type !== 'image/' + m.format ||
    (m.pages || 1) > 1 ||
    m.width > 8192 ||
    m.height > 8192
  )
    throw Error()
  const { width: w, height: h } = m.autoOrient
  const ratio = slot === 'logo' ? 1 : 8 / 3
  const width = Math.min(w, Math.round(h * ratio)),
    height = Math.min(h, Math.round(w / ratio))
  const crop = {
    width,
    height,
    left: Math.round(((w - width) * position) / 100),
    top: Math.round(((h - height) * position) / 100),
  }
  const output = await image
    .rotate()
    .extract(crop)
    .resize(slot === 'logo' ? 480 : 1600, undefined, { withoutEnlargement: true })
    .webp({ quality: 84 })
    .toBuffer()
  if (output.length > 5242880) throw Error()
  return { bytes: output, ext: 'webp', type: 'image/webp' }
}
