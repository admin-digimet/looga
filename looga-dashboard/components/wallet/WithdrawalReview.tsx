import type { WithdrawalReviewData } from '../../lib/wallet/withdrawal-confirmation'
import { formatXof } from '../../lib/wallet/formatters'
import { payoutMethods } from '../../lib/wallet/payout-history'

export default function WithdrawalReview({review,consent,onConsent,onConfirm,onAmount,onDestination}:{review:WithdrawalReviewData;consent:boolean;onConsent:(value:boolean)=>void;onConfirm:()=>void;onAmount:()=>void;onDestination:()=>void}){
  return <>
    <h3>Vérifie ta demande.</h3>
    <p>Assure-toi que le montant et la destination sont corrects.</p>
    <div className="wallet-withdrawal-review-card">
      <div className="wallet-withdrawal-review-brand"><strong>LOOGA PRO</strong><span>XOF</span></div>
      <dl>
        <div className="wallet-withdrawal-review-net"><dt>Montant net estimé à recevoir</dt><dd data-testid="review-net">{formatXof(review.net)}</dd></div>
        <div><dt>Montant brut demandé</dt><dd data-testid="review-gross">{formatXof(review.gross)}</dd></div>
        <div><dt>Commission Looga (8 %)</dt><dd data-testid="review-fee">{formatXof(review.fee)}</dd></div>
      </dl>
    </div>
    <dl className="wallet-withdrawal-estimate"><div><dt>Destination</dt><dd>{payoutMethods[review.method]}</dd></div><div><dt>Coordonnées masquées</dt><dd>{review.masked}</dd></div><div><dt>Solde disponible brut</dt><dd data-testid="review-balance">{formatXof(review.balance)}</dd></div><div><dt>Solde restant estimé</dt><dd data-testid="review-remaining">{formatXof(review.remaining)}</dd></div></dl>
    <div className="wallet-withdrawal-actions"><button type="button" onClick={onAmount}>Modifier le montant</button><button type="button" onClick={onDestination}>Modifier la destination</button></div>
    <label className="wallet-withdrawal-consent"><input type="checkbox" checked={consent} onChange={e=>onConsent(e.target.checked)}/><span>J’ai vérifié le montant et les coordonnées de destination.</span></label>
    <button type="button" className="wallet-withdrawal-primary" disabled={!consent} onClick={onConfirm}>Confirmer la simulation</button>
    <p className="wallet-withdrawal-note">Aucun fonds réel ne sera débité. Aucune demande réelle ne sera transmise.</p>
  </>
}
