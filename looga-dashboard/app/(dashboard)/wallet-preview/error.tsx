'use client'
// Deliberately generic: never render wallet data or the error/digest, even on a blocked route.
export default function ErrorPage({reset}:{error:Error;reset:()=>void}){
  return <section className="p-4" role="alert"><h2>Impossible de charger cette page</h2><p>Vérifie ta connexion et réessaie.</p><button type="button" onClick={reset}>Réessayer</button></section>
}
