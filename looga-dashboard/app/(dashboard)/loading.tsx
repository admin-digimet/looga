import {DashboardLayout} from '@/components/dashboard/DashboardLiveLayout'
import './route-state.css'
function Placeholder({kind}:{kind:string}){
 return <div className="dash-panel dash-skeleton-panel" data-kind={kind} aria-hidden="true"><span className="dash-skeleton-line"/><span className="dash-skeleton-line"/><span className="dash-skeleton-line"/></div>
}
export default function Loading(){
 return <div className="pro-dashboard" data-route-state="loading" aria-busy="true"><div className="dash-probe dash-stack"><p role="status" className="dash-sr-only">Chargement de la vue d’ensemble</p><Placeholder kind="header"/><DashboardLayout slots={{alertSummary:null,period:<Placeholder kind="period"/>,finance:<Placeholder kind="finance"/>,balance:<Placeholder kind="balance"/>,events:<Placeholder kind="events"/>,chart:<Placeholder kind="chart"/>,alerts:<Placeholder kind="alerts"/>,actions:<Placeholder kind="actions"/>,activity:<Placeholder kind="activity"/>}}/></div></div>
}
