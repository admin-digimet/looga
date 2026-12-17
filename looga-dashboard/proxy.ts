import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

import { canViewCommandCenterPreview, isCommandCenterPreviewPath } from './lib/events/command-center/preview-access'
import { canViewRegisterPreview, isRegisterPreviewPath } from './lib/register/preview-access'

import { canViewTeamPreview, isTeamPreviewPath } from './lib/team/preview-access'

const PUBLIC_ORGANIZER_FONTS = new Set([
  '/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2',
  '/fonts/organizer/dm-sans-5.3.0-latin-500-normal.woff2',
  '/fonts/organizer/dm-sans-5.3.0-latin-600-normal.woff2',
  '/fonts/organizer/dm-sans-5.3.0-latin-700-normal.woff2',
  '/fonts/organizer/syne-5.2.6-latin-400-normal.woff2',
  '/fonts/organizer/syne-5.2.6-latin-600-normal.woff2',
  '/fonts/organizer/syne-5.2.6-latin-700-normal.woff2',
  '/fonts/organizer/syne-5.2.6-latin-800-normal.woff2',
])

export async function proxy(request: NextRequest) {
  // I01.10.04.02: public, versioned font bytes only; never bypass application routes.
  if ((request.method === 'GET' || request.method === 'HEAD') &&
      PUBLIC_ORGANIZER_FONTS.has(request.nextUrl.pathname)) {
    return NextResponse.next({
      headers: {
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  }
  // I01.10.02: exact, local-only, simulation route; no Supabase call.
  if (isRegisterPreviewPath(request.nextUrl.pathname)) {
    const enabled = canViewRegisterPreview({
      nodeEnv: process.env.NODE_ENV,
      enabled: process.env.LOOGA_REGISTER_PREVIEW,
      vercel: process.env.VERCEL,
      vercelEnv: process.env.VERCEL_ENV,
    }, request.nextUrl.hostname)
    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })
  }
  // CC04.01: exact local-only route; no authentication or business transport.
  if (isCommandCenterPreviewPath(request.nextUrl.pathname)) {
    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewCommandCenterPreview({
      nodeEnv: process.env.NODE_ENV,
      enabled: process.env.LOOGA_COMMAND_CENTER_PREVIEW,
      vercel: process.env.VERCEL,
      vercelEnv: process.env.VERCEL_ENV,
    }, request.nextUrl.hostname)
    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })
  }
  // T02.01: exact local-only route, before any authentication or business transport.
  if (isTeamPreviewPath(request.nextUrl.pathname)) {
    const enabled = (request.method === 'GET' || request.method === 'HEAD') && canViewTeamPreview({
      nodeEnv: process.env.NODE_ENV,
      enabled: process.env.LOOGA_TEAM_PREVIEW,
      vercel: process.env.VERCEL,
      vercelEnv: process.env.VERCEL_ENV,
    }, request.nextUrl.hostname, request.headers.get('host'))
    const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' }
    return enabled ? NextResponse.next({ request, headers }) : new NextResponse(null, { status: 404, headers })
  }
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Rafraîchit la session Supabase à chaque requête
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isAuthPage = pathname === '/login' || pathname === '/register'
  const isCallbackRoute = pathname.startsWith('/auth/')

  if (/^\/api\/(team|events)(?:\/|$)/.test(pathname)) {
    const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' }
    if (!user) return NextResponse.json({ error: 'Connexion requise.' }, { status: 401, headers })
    const { data, error } = await supabase.from('profiles').select('role,is_active').eq('id', user.id).maybeSingle()
    if (error) return NextResponse.json({ error: 'Autorisation indisponible.' }, { status: 503, headers })
    if (data?.role !== 'organizer' || data.is_active !== true) {
      return NextResponse.json({ error: 'Accès refusé.' }, { status: 403, headers })
    }
  }

  // Non connecté → login
  if (!user && !isAuthPage && !isCallbackRoute) {
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Connecté → hors des pages auth
  if (user && pathname === '/login' && request.nextUrl.searchParams.get('error') === 'not_organizer') {
    return supabaseResponse
  }
  if (user && isAuthPage) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
