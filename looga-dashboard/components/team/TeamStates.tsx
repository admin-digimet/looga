import type {State} from '@/lib/team/contracts'
export const blocking=(s:State)=>['ET14','ET15','ET18','ET19'].includes(s.scenario)
export function TeamState({state,retry}:{state:State;retry:()=>void}){
 const messages:Record<string,[string,string,string]>={ET14:['Chargement de Mon équipe','Récupération des données…','Terminer le chargement simulé'],ET15:['Impossible de charger Mon équipe','Aucune donnée fiable disponible.','Réessayer'],ET18:['Ta session a expiré','Reconnecte-toi pour accéder aux ressources.','Simuler la reconnexion'],ET19:['Ressource inaccessible','Cette ressource est introuvable ou non autorisée.','Retour à Mon équipe'],ET17:['Connexion interrompue','Lecture des dernières données fictives ; modifications bloquées.','Réessayer'],ET16:['Statistiques indisponibles','Les données de scans ne sont pas disponibles.','Actualiser les statistiques']}
 const m=messages[state.scenario];if(!m)return null
 return <section className="tp-card tp-state" role="status"><h2>{m[0]}</h2>{state.scenario==='ET14'&&<div className="tp-skeleton"><i/><i/><i/></div>}<p>{m[1]}</p><button className="tp-button" onClick={retry}>{m[2]}</button></section>
}
