'use client'
import { useEffect, useState } from 'react'
import { organization, type PublicOrg } from '@/lib/api/organization'
export function VerifiedHost({ id }: { id: string }) {
  const [p, set] = useState<PublicOrg | null>(null)
  useEffect(() => {
    let active = true
    const refresh = () => {
      set(null)
      organization(id)
        .then((org) => {
          if (active) set(org)
        })
        .catch(() => {})
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [id])
  return p && p.id === id ? (
    <a href={'/organisateur/' + id} className="inline-flex gap-2 items-center py-3">
      {p.name}
      {p.verified && <strong style={{ color: '#ff803d' }}>✓ Vérifié</strong>} ↗
    </a>
  ) : null
}
