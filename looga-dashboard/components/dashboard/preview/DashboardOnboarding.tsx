'use client'
import { useRef,useState } from 'react'
import type { DashboardSnapshot } from '@/lib/dashboard/model'
import { onboardingState,type OnboardingStepId } from '@/lib/dashboard/onboarding'
import { DashboardPanel,DashboardButton } from './DashboardUI'
export default function DashboardOnboarding({snapshot,onCreate,onPublish,onPrepare}:{snapshot:DashboardSnapshot;onCreate:()=>void;onPublish:()=>void;onPrepare:(step:'tickets'|'details')=>void}){
 const state=onboardingState(snapshot)
 const dialog=useRef<HTMLDialogElement>(null)
 const [step,setStep]=useState<'tickets'|'details'|'resume'>('resume')
 if(state.stage==='full')return null
 const isNew=state.stage==='new'
 const ready=state.steps.filter(s=>s.id==='tickets'||s.id==='details').every(s=>s.done)
 function open(next:typeof step){setStep(next);dialog.current?.showModal()}
 function isDisabled(id:OnboardingStepId){return (id==='publish'&&!ready)||(isNew&&id!=='create')}
 function handleStep(id:OnboardingStepId){if(isDisabled(id))return;if(id==='create')onCreate();else if(id==='publish')onPublish();else open(id)}
 return <div className="dash-onboarding">
 <DashboardPanel tone="dark"><p className="dash-muted">LOOGA PRO · PREMIER ÉVÉNEMENT</p><h2 className="dash-onboarding-title">{isNew?'Ton prochain événement commence ici.':'Ton événement prend forme.'}</h2><p>{isNew?'Crée ton événement, configure ta billetterie et commence à vendre.':'Finalise '+state.draft?.title+' avant de le publier.'}</p><DashboardButton onClick={isNew?onCreate:()=>open('resume')}>{isNew?'Créer mon premier événement':'Reprendre mon brouillon'} →</DashboardButton></DashboardPanel>
 <DashboardPanel><div className="dash-upcoming-heading"><h2>Bien démarrer</h2><strong>{state.completed}/4 étapes</strong></div><div className="dash-fill-track" role="progressbar" aria-label="Progression" aria-valuemin={0} aria-valuemax={4} aria-valuenow={state.completed}><div className="dash-fill-bar" style={{width:state.completed/4*100+'%'}}/></div><div className="dash-stack">{state.steps.map(s=><div className="dash-onboarding-step" key={s.id}><span className="dash-step-mark" data-done={s.done} aria-label={s.done?'Terminé':'À faire'}>{s.done?'✓':'○'}</span><strong>{s.label}</strong>{!s.done&&<DashboardButton variant="ghost" disabled={isDisabled(s.id)} onClick={()=>handleStep(s.id)}>{s.id==='publish'?'Publier':'Commencer'}</DashboardButton>}</div>)}</div><p className="dash-muted">Le tableau de bord complet s’active dès la première publication, même sans vente. Cette simulation ne crée aucun événement réel.</p></DashboardPanel>
 <dialog ref={dialog} className="dash-header-dialog" aria-labelledby="dash-onboarding-dialog"><div className="dash-stack"><h2 id="dash-onboarding-dialog">{step==='tickets'?'Configurer la billetterie':step==='details'?'Finaliser les informations':'Reprendre le brouillon'}</h2><p>Aperçu de ta progression. Aucune donnée réelle n’est enregistrée.</p>{step==='resume'?<><DashboardButton onClick={()=>setStep('tickets')}>Configurer la billetterie</DashboardButton><DashboardButton onClick={()=>setStep('details')}>Finaliser les informations</DashboardButton></>:<DashboardButton onClick={()=>{dialog.current?.close();onPrepare(step)}}>Simuler cette étape terminée</DashboardButton>}<DashboardButton variant="secondary" onClick={()=>dialog.current?.close()}>Fermer</DashboardButton></div></dialog>
 </div>
}
