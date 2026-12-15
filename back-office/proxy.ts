import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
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
  const isLoginPage = pathname === '/login'
  const isMfaRoute = pathname === '/setup-mfa' || pathname.startsWith('/login/verify')
  const isCallbackRoute = pathname.startsWith('/auth/')
  const isPublic = isLoginPage || isMfaRoute || isCallbackRoute

  // Non connecté → login
  if (!user && !isPublic) {
    if (pathname.startsWith('/api/admin/')) {
      return NextResponse.json({ error: 'Authentification requise.' }, {
        status: 401, headers: { 'Cache-Control': 'private, no-store' },
      })
    }
    return NextResponse.redirect(new URL('/login', request.url))
  }

  // Connecté → ne plus afficher la page de login email/mdp
  if (user && isLoginPage) {
    return NextResponse.redirect(new URL('/', request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
