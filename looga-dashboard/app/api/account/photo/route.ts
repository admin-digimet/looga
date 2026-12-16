import { personalContext } from '@/lib/personal-server'
export async function GET() {
  const headers = {
    'Cache-Control': 'private, no-store',
    Vary: 'Cookie',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
  }
  try {
    const ctx = await personalContext()
    if (ctx?.saved.photo) {
      const { data } = await ctx.storage.download(ctx.path(ctx.saved.photo))
      if (data) return new Response(data, { headers: { ...headers, 'Content-Type': 'image/webp' } })
    }
  } catch {}
  return new Response(null, { status: 404, headers })
}
