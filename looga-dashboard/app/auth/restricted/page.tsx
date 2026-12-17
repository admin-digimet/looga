'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export default function Restricted() {
  const [error, setError] = useState(false)
  async function disconnect() {
    try {
      const result = await createClient().auth.signOut({ scope: 'local' })
      if (!result.error) {
        window.location.replace('/login')
        return
      }
    } catch {
      // Keep the user on this page if the local session could not be closed.
    }
    setError(true)
  }
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-2xl font-bold">Accès Organizer indisponible</h1>
      <p className="my-4">Vérifie que tu utilises un compte organisateur actif.</p>
      <button type="button" className="btn" onClick={disconnect}>Changer de compte</button>
      {error && <p role="alert">Déconnexion impossible. Réessaie dans un instant.</p>}
    </main>
  )
}
