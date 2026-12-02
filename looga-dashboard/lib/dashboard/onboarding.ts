import type { DashboardSnapshot } from './model'
export type OnboardingStepId = 'create' | 'tickets' | 'details' | 'publish'
export type OnboardingStep = {id:OnboardingStepId;label:string;done:boolean}
export function onboardingState(snapshot:DashboardSnapshot){
 if(snapshot.organizer.hasPublishedBefore||snapshot.events.some(e=>e.status==='published'||e.status==='past'))return {stage:'full' as const}
 const draft=snapshot.events.filter(e=>e.status==='draft').sort((a,b)=>a.id.localeCompare(b.id))[0]
 const steps:readonly OnboardingStep[]=[{id:'create',label:'Créer un événement',done:!!draft},{id:'tickets',label:'Configurer la billetterie',done:draft?.ticketsConfigured===true},{id:'details',label:'Finaliser les informations',done:draft?.draftComplete===true},{id:'publish',label:'Publier l’événement',done:false}]
 return {stage:draft?'draft' as const:'new' as const,draft,steps,completed:steps.filter(s=>s.done).length}
}
