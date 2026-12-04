export default function WithdrawalError({onRetry,onEdit}:{onRetry:()=>void;onEdit:()=>void}){
  return <div className="wallet-withdrawal-complete">
    <div className="wallet-withdrawal-result wallet-withdrawal-result-error" role="alert"><span aria-hidden="true">!</span><h3>La confirmation n’a pas abouti</h3><p>Une erreur simulée est survenue. Aucun fonds n’a été débité. Tu peux vérifier ton brouillon avant de réessayer.</p></div>
    <button type="button" className="wallet-withdrawal-primary" onClick={onRetry}>Réessayer</button>
    <button type="button" onClick={onEdit}>Modifier ma demande</button>
  </div>
}
