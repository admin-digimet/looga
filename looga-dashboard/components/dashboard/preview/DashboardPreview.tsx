'use client'
import { useEffect,useState } from 'react'
import { createDemoProvider,SCENARIOS } from '@/lib/dashboard/fixtures'
import type { DashboardPeriod,DashboardResult,PreviewScenario } from '@/lib/dashboard/model'
import { dashboardAlerts } from '@/lib/dashboard/alerts'
import { DEFAULT_PERIOD } from '@/lib/dashboard/periods'
import { onboardingState } from '@/lib/dashboard/onboarding'
import DashboardOnboarding from './DashboardOnboarding'
import DashboardHeader from './DashboardHeader'
import DashboardStructure from './DashboardStructure'
import { DashboardButton,DashboardLoading,DashboardNotice,DashboardPanel } from './DashboardUI'

export default function DashboardPreview(){
 const [creationOpen,setCreationOpen]=useState(false)
 const [period,setPeriod]=useState<DashboardPeriod>(DEFAULT_PERIOD)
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
 function choose(next:PreviewScenario){setCreationOpen(false);setResult(null);setScenario(next);setAttempt(v=>v+1)}
 function prepare(step:'tickets'|'details'){setResult(r=>r?.status==='ready'?{...r,snapshot:{...r.snapshot,events:r.snapshot.events.map(e=>e.status==='draft'?{...e,...(step==='tickets'?{ticketsConfigured:true}:{draftComplete:true})}:e)}}:r)}
 const stage=result?.status==='ready'?onboardingState(result.snapshot).stage:null
 const alerts=result?.status==='ready'?dashboardAlerts(result.snapshot):[]
 return <main className="pro-dashboard"><div className="dash-probe dash-stack">
  <aside className="dash-demo-toolbar" aria-label="Outils de prévisualisation"><div className="dash-demo-label"><strong>LOOGA PRO · D17.06</strong><span>Prévisualisation · données fictives</span></div><details className="dash-demo-settings"><summary>Scénarios de test</summary><div className="dash-stack"><label className="dash-stack"><span>Situation de l’organisateur</span><select className="dash-select w-full" value={scenario} onChange={e=>choose(e.target.value as PreviewScenario)}>{SCENARIOS.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label><div className="dash-row"><DashboardButton onClick={()=>choose('active')}>Réinitialiser</DashboardButton><DashboardButton variant="secondary" onClick={()=>choose('new')}>Compte vide</DashboardButton><DashboardButton variant="ghost" onClick={()=>choose('unavailable')}>Simuler une erreur</DashboardButton></div></div></details></aside>
  <div aria-busy={result===null}>
   {!result?<DashboardPanel><DashboardLoading/></DashboardPanel>:result.status==='unavailable'?<DashboardPanel><DashboardNotice tone="error">Impossible de charger tes données. Réessaie.</DashboardNotice><div className="dash-row"><DashboardButton onClick={()=>choose(scenario)}>Réessayer</DashboardButton><DashboardButton variant="secondary" onClick={()=>choose('active')}>Revenir au scénario actif</DashboardButton></div></DashboardPanel>:<div className="dash-stack">
    <DashboardHeader alerts={alerts} snapshot={result.snapshot}/>
    {stage==='full'&&<h2 className="dash-overview-title">Vue d’ensemble</h2>}
    {creationOpen&&<DashboardPanel><h2>Création d’un événement · démo</h2><p>Aucun événement réel créé. Le tableau de bord complet reste actif.</p><DashboardButton onClick={()=>setCreationOpen(false)}>Fermer</DashboardButton></DashboardPanel>}
    {stage==='full'?<DashboardStructure alerts={alerts} snapshot={result.snapshot} period={period} onPeriodChange={setPeriod} onCreate={()=>setCreationOpen(true)}/>:<DashboardOnboarding snapshot={result.snapshot} onCreate={()=>choose('draft')} onPrepare={prepare} onPublish={()=>choose('published')}/>}
    <details className="dash-demo-diagnostics"><summary>Informations techniques de la simulation</summary><p className="dash-muted">Enregistrements : {result.snapshot.events.length} événements · {result.snapshot.sales.length} ventes · {result.snapshot.activities.length} activités. Publication antérieure : {result.snapshot.organizer.hasPublishedBefore?'Oui':'Non'}. Ces compteurs ne sont pas des KPI.</p></details>
   </div>}
  </div>
  <footer className="dash-demo-footer">Prévisualisation isolée · aucune opération réelle. Comparaisons calculées selon les données connues à la date de référence.</footer>
 </div></main>
}
