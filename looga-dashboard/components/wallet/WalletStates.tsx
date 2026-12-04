'use client'
import type {WalletDataState} from '../../lib/wallet/types'
import type {Connectivity} from '../../lib/wallet/resilience'

export function WalletSkeleton({label='Chargement sécurisé des informations financières…'}:{label?:string}={}){
  return <section className="wallet-state-skeleton" data-testid="wallet-state-skeleton" aria-busy="true">
    <p role="status">{label}</p>
    <div className="wallet-state-skeleton-grid" aria-hidden="true">
      <div className="wallet-state-skeleton-card wallet-state-skeleton-dark"><span/><span/><span/></div>
      <div className="wallet-state-skeleton-card"><span/><span/><span/></div>
      <div className="wallet-state-skeleton-card"><span/><span/><span/></div>
    </div>
  </section>
}
export function WalletStateNotice({state,connectivity,pending,retryAllowed,retry}:{state:WalletDataState;connectivity:Connectivity;pending:boolean;retryAllowed:boolean;retry:()=>void}){
  if(state.state==='loading')return <WalletSkeleton/>
  if(state.state==='restricted')return <section className="wallet-state-notice" data-testid="wallet-state-notice" role="status"><p>Accès restreint. Reconnecte-toi si ta session a expiré.</p></section>
  if(state.state==='refreshing')return <section className="wallet-state-notice" data-testid="wallet-state-notice" role="status"><p>Actualisation en cours. Les dernières données autorisées sont affichées ; retrait désactivé.</p></section>
  if(state.state==='ready'){
    const c=state.data.capabilities
    if(c.balance==='available'&&c.transactionHistory==='available'&&c.payoutHistory==='available'&&c.financialCharts==='available')return null
    return <section className="wallet-state-notice" data-testid="wallet-state-notice" role="status"><p>Certaines informations financières sont indisponibles ou restreintes.</p></section>
  }
  return <section className="wallet-state-notice" data-testid="wallet-state-notice">
    <p role="status">{connectivity==='offline'?'Connexion indisponible. Reconnecte-toi pour réessayer.':connectivity==='recovering'?'Connexion rétablie. Réessaie pour vérifier les informations.':'Informations financières indisponibles. Tu peux réessayer.'}</p>
    <button type="button" disabled={!retryAllowed||pending} onClick={retry}>{pending?'Actualisation…':'Réessayer'}</button>
  </section>
}
