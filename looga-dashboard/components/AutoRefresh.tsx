'use client'

import { useRouter, usePathname } from 'next/navigation'
import { useEffect } from 'react'

export default function AutoRefresh({ intervalMs = 60_000 }: { intervalMs?: number }) {
  const router = useRouter()
  const pathname = usePathname()
  useEffect(() => {
    if (pathname === '/' || pathname === '/payouts') return
    const id = setInterval(() => router.refresh(), intervalMs)
    return () => clearInterval(id)
  }, [router, intervalMs, pathname])
  return null
}
