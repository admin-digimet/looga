import type { WithdrawalReviewData } from '../../lib/wallet/withdrawal-confirmation'
import { formatXof } from '../../lib/wallet/formatters'
import { payoutMethods } from '../../lib/wallet/payout-history'

export default function WithdrawalSuccess({review,onClose}:{review:WithdrawalReviewData;onClose:()=>void}){
  return <div className="wallet-withdrawal-complete">
    <div className="wallet-withdrawal-result wallet-withdrawal-result-success" role="status"><span aria-hidden="true">✓</span><h3>C’est noté !</h3><strong>Simulation réussie</strong><p>Aucune demande réelle n’a été transmise. Aucun fonds débité.</p></div>
    <dl className="wallet-withdrawal-estimate"><div className="wallet-withdrawal-net"><dt>Montant net estimé</dt><dd>{formatXof(review.net)}</dd></div><div><dt>Montant brut</dt><dd>{formatXof(review.gross)}</dd></div><div><dt>Destination</dt><dd>{payoutMethods[review.method]}</dd></div><div><dt>Coordonnées masquées</dt><dd>{review.masked}</dd></div><div><dt>Résultat</dt><dd>Simulation uniquement</dd></div></dl>
    <button type="button" className="wallet-withdrawal-primary" onClick={onClose}>Retour au portefeuille</button>
  </div>
}
