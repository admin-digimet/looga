'use client'
import { useEffect,useState } from 'react'
import { createDemoProvider,SCENARIOS } from '@/lib/dashboard/fixtures'
import type { DashboardResult,PreviewScenario } from '@/lib/dashboard/model'
import { DashboardButton,DashboardEmpty,DashboardLoading,DashboardNotice,DashboardPanel } from './DashboardUI'

export default function DashboardPreview(){
 const [scenario,setScenario]=useState<PreviewScenario>('active')
 const [result,setResult]=useState<DashboardResult|null>(null)
 const [attempt,setAttempt]=useState(0)
 useEffect(()=>{
  let cancelled=false
  Promise.resolve().then(()=>createDemoProvider(scenario).load()).then(
   value=>{if(!cancelled)setResult(value)},
   ()=>{if(!cancelled)setResult({status:'unavailable',source:'demo',message:'Échec de la simulation.'})})
  return ()=>{cancelled=true}
 },[scenario,attempt])
 function choose(next:PreviewScenario){setResult(null);setScenario(next);setAttempt(v=>v+1)}
 return <main className="pro-dashboard"><div className="dash-probe dash-stack">
  <header className="dash-stack"><p className="dash-eyebrow">LOOGA PRO · D02</p><h1>Prévisualisation du tableau de bord</h1><DashboardNotice>Mode démonstration — données fictives uniquement. Le tableau de bord actuel reste inchangé.</DashboardNotice></header>
  <DashboardPanel><h2>Scénario de démonstration</h2><label className="dash-stack"><span className="font-semibold">Situation de l’organisateur</span><select className="dash-select w-full" value={scenario} onChange={e=>choose(e.target.value as PreviewScenario)}>{SCENARIOS.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
   <div className="dash-row"><DashboardButton onClick={()=>choose('active')}>Réinitialiser</DashboardButton><DashboardButton variant="secondary" onClick={()=>choose('new')}>Tester un compte vide</DashboardButton><DashboardButton variant="ghost" onClick={()=>choose('unavailable')}>Tester une erreur</DashboardButton><DashboardButton disabled>Action indisponible</DashboardButton></div>
  </DashboardPanel>
  <div aria-busy={result===null}>
   {!result?<DashboardPanel><DashboardLoading/></DashboardPanel>:result.status==='unavailable'?<DashboardPanel><DashboardNotice tone="error">{result.message}</DashboardNotice><div className="dash-row"><DashboardButton onClick={()=>choose(scenario)}>Réessayer</DashboardButton><DashboardButton variant="secondary" onClick={()=>choose('active')}>Revenir au scénario actif</DashboardButton></div></DashboardPanel>:<div className="dash-stack">
    <DashboardPanel tone="dark"><p className="dash-muted">Organisation fictive</p><h2>{result.snapshot.organizer.name}</h2><p className="dash-muted">Horloge de référence : {result.snapshot.asOf}</p></DashboardPanel>
    {result.snapshot.events.length===0?<DashboardPanel><DashboardEmpty title="Aucun événement" detail="Ce scénario ne contient encore aucun événement."/><div><DashboardButton onClick={()=>choose('draft')}>Simuler un premier brouillon</DashboardButton></div></DashboardPanel>:<DashboardPanel><h2>Contrat de données</h2><dl className="dash-grid">
     <div><dt className="dash-muted">Enregistrements événements</dt><dd className="dash-number">{result.snapshot.events.length}</dd></div>
     <div><dt className="dash-muted">Enregistrements ventes</dt><dd className="dash-number">{result.snapshot.sales.length}</dd></div>
     <div><dt className="dash-muted">Enregistrements activités</dt><dd className="dash-number">{result.snapshot.activities.length}</dd></div>
     <div><dt className="dash-muted">Publication antérieure</dt><dd className="dash-number">{result.snapshot.organizer.hasPublishedBefore?'Oui':'Non'}</dd></div>
    </dl></DashboardPanel>}
    <DashboardPanel><DashboardNotice tone="success">Source de démonstration chargée.</DashboardNotice><DashboardNotice tone="warning">Les compteurs sont techniques, pas des KPI financiers.</DashboardNotice></DashboardPanel>
   </div>}
  </div>
  <p className="dash-muted">D02 — Composants et identité visuelle. La disposition définitive et les indicateurs métier seront intégrés dans les lots suivants.</p>
 </div></main>
}
