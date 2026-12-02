'use client'

import { useEffect, useState } from 'react'
import { createDemoProvider, SCENARIOS } from '@/lib/dashboard/fixtures'
import type { DashboardResult, PreviewScenario } from '@/lib/dashboard/model'

export default function DashboardPreview() {
  const [scenario, setScenario] = useState<PreviewScenario>('active')
  const [result, setResult] = useState<DashboardResult | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.resolve().then(() => createDemoProvider(scenario).load()).then(
      value => { if (!cancelled) setResult(value) },
      () => { if (!cancelled) setResult({ status: 'unavailable', source: 'demo', message: 'Échec de la simulation.' }) },
    )
    return () => { cancelled = true }
  }, [scenario])

  return (
    <main className="mx-auto max-w-4xl p-4 sm:p-8 flex flex-col gap-5">
      <header>
        <p className="text-sm font-semibold text-primary">LOOGA PRO · D01</p>
        <h1 className="text-2xl font-heading font-bold">Prévisualisation du tableau de bord</h1>
        <p className="mt-2 text-sm">Données fictives uniquement. Cette page ne remplace pas le tableau de bord actuel.</p>
      </header>
      <label className="flex flex-col gap-2 max-w-md">
        <span className="font-semibold">Scénario de démonstration</span>
        <select className="select w-full min-h-12" value={scenario} onChange={e => { setResult(null); setScenario(e.target.value as PreviewScenario) }}>
          {SCENARIOS.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <section className="rounded-xl border border-base-300 bg-base-200 p-4" aria-live="polite" aria-busy={result === null}>
        {!result ? <p>Chargement de la simulation…</p> : result.status === 'unavailable' ? (
          <p role="alert">{result.message}</p>
        ) : (
          <>
            <h2 className="font-heading font-bold">{result.snapshot.organizer.name}</h2>
            <p className="text-sm mt-2">Horloge de référence : {result.snapshot.asOf}</p>
            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div><dt>Enregistrements événements</dt><dd className="font-bold">{result.snapshot.events.length}</dd></div>
              <div><dt>Enregistrements ventes</dt><dd className="font-bold">{result.snapshot.sales.length}</dd></div>
              <div><dt>Enregistrements activités</dt><dd className="font-bold">{result.snapshot.activities.length}</dd></div>
              <div><dt>Première publication passée</dt><dd className="font-bold">{result.snapshot.organizer.hasPublishedBefore ? 'Oui' : 'Non'}</dd></div>
            </dl>
          </>
        )}
      </section>
      <p className="text-sm">D01 : validation du contrat de données et des scénarios. Le design et les calculs KPI seront ajoutés dans les lots suivants.</p>
    </main>
  )
}
