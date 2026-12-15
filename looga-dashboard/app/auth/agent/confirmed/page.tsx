'use client'
import { useEffect } from 'react'
export default function Confirmed() {
  useEffect(() => {
    history.replaceState(null, '', location.pathname)
  }, [])
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-xl font-bold">Confirmation de l’adresse</h1>
      <p>
        Retourne dans ton invitation Looga Scan et choisis « Connexion ». Si la confirmation a expiré,
        demande un nouveau lien de confirmation.
      </p>
    </main>
  )
}
