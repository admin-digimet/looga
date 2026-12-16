'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
export default function Login() {
  const [busy, wait] = useState(false),
    [error, fail] = useState(false)
  return (
    <main className="max-w-md mx-auto my-12 p-6">
      <h1 className="font-bold text-2xl">Mon compte Looga</h1>
      <form
        className="grid gap-4 mt-6"
        onSubmit={async (e) => {
          e.preventDefault()
          if (busy) return
          const f = new FormData(e.currentTarget)
          wait(true)
          try {
            const id = String(f.get('identifier')).trim(),
              password = String(f.get('password'))
            const { error } = await createClient().auth.signInWithPassword(
              id.includes('@') ? { email: id, password } : { phone: id, password },
            )
            if (error) throw Error()
            location.reload()
          } catch {
            fail(true)
            wait(false)
          }
        }}
      >
        <label>
          E-mail ou téléphone international
          <input className="input" name="identifier" autoComplete="username" required />
        </label>
        <label>
          Mot de passe
          <input
            type="password"
            name="password"
            className="input"
            autoComplete="current-password"
            required
          />
        </label>
        <button className="btn bg-orange-500" disabled={busy}>
          Se connecter
        </button>
        {error && <p role="alert">Connexion impossible.</p>}
      </form>
    </main>
  )
}
