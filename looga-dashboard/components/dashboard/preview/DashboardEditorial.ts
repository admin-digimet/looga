import type { DashboardAlert } from '@/lib/dashboard/alerts'

// Presentation only: alert IDs, thresholds, priorities and actions remain untouched.
export function alertCopy(alert: DashboardAlert): {title:string;detail:string;action:string} {
 const {title,detail,action}=alert
 if(alert.id.startsWith('stock:')) return {title:'Billetterie bientôt complète',detail:detail.replace(/(\d+) place\(s\) disponible\(s\)/g,(_,n:string)=>n+(n==='1'?' place disponible':' places disponibles')),action}
 if(alert.id.startsWith('scanner:')) return {title:'Équipe à compléter',detail:'Aucun agent de contrôle affecté · '+detail,action:'Gérer mon équipe'}
 if(alert.id.startsWith('fill:')) return {title:'Remplissage à surveiller',detail,action}
 if(alert.id.startsWith('payout:')) return {title,detail:detail==='Consulte le détail de la demande.'?'Consulte le motif du refus avant de renouveler ta demande.':detail,action}
 return {title,detail,action}
}
