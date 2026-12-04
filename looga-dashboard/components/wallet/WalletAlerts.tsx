import type { WalletDataState } from '../../lib/wallet/types'
import type { Overview } from '../../lib/wallet/overview'
import { presentVigilance } from '../../lib/wallet/vigilance'
import { formatXof } from '../../lib/wallet/formatters'

const copy = {
  V01: ['Reversements en cours','Les demandes en attente ou approuvées suivent leur traitement normal. Consulte l’onglet Reversements pour le suivi.'],
  V02: ['Fonds réservés','Ces fonds ne sont pas disponibles pour un nouveau retrait.'],
  V03: ['Solde disponible nul','Aucun fonds disponible au retrait actuellement.'],
  V04: ['Reversements refusés dans l’historique','Consulte l’onglet Reversements pour les détails disponibles. Un refus historique ne prouve pas qu’un incident reste ouvert.'],
  V05: ['Accès restreint','Certaines informations ne sont pas accessibles avec tes autorisations actuelles.'],
  V06: ['Historique de reversements invalide','Les données concernées ne peuvent pas être utilisées pour la vigilance.'],
  V07: ['Solde incohérent','Les données du solde ne peuvent pas être rapprochées. Vérifie les informations lors d’une prochaine actualisation.'],
} as const
const levels = {alert:'Alerte',attention:'Attention',information:'Information'} as const
export default function WalletAlerts({state,balance}:{state:WalletDataState;balance:Overview['balance']}) {
  const view=presentVigilance(state,balance)
  return <section className="wallet-analysis-panel wallet-vigilance" aria-labelledby="wallet-vigilance-title" data-testid="wallet-vigilance" data-state={view.state}>
    <h3 id="wallet-vigilance-title">Vigilance financière</h3>
    <p>Points de suivi issus des informations financières disponibles.</p>
    <div role="status">
      {view.state==='loading'?<p>Chargement de la vigilance…</p>:
       view.state==='refreshing'?<p>Actualisation en cours. Les constats seront disponibles après actualisation.</p>:
       view.state==='unavailable'?<p>Vigilance indisponible. L’absence de données ne signifie pas l’absence de risque.</p>:
       view.state==='partial'?<p>Vigilance partielle. Certaines données ne sont pas exploitables.</p>:
       view.state==='ready'&&!view.signals.length?<p>Aucun point de suivi identifié dans les données disponibles.</p>:null}
    </div>
    {view.signals.length>0&&<ul className="wallet-vigilance-list">{view.signals.map(signal=><li key={signal.id} data-signal={signal.id} className={'wallet-vigilance-item wallet-vigilance-'+signal.level}>
      <span className="wallet-vigilance-level">{levels[signal.level]}</span>
      <strong>{copy[signal.id][0]}{signal.count!==undefined?' · '+signal.count:''}</strong>
      {signal.amount!==undefined&&<strong>{formatXof(signal.amount)}</strong>}
      <p>{copy[signal.id][1]}</p>
    </li>)}</ul>}
  </section>
}
