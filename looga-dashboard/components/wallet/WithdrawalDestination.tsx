import { PAYOUT_METHODS } from '../../lib/wallet/types'
import type { PayoutMethod } from '../../lib/wallet/types'
import type { DestinationDraft } from '../../lib/wallet/withdrawal'
import { emptyDestination,validateDestination } from '../../lib/wallet/withdrawal'
import { payoutMethods } from '../../lib/wallet/payout-history'

export default function WithdrawalDestination({draft,onDraft,onBack,onNext}:{draft:DestinationDraft;onDraft:(value:DestinationDraft)=>void;onBack:()=>void;onNext:()=>void}){
  const valid=validateDestination(draft).ok
  const select=(method:PayoutMethod)=>{if(method!==draft.method)onDraft({...emptyDestination(method),phone:draft.phone})}
  return <>
    <p>Où souhaites-tu recevoir tes fonds ?</p>
    <fieldset className="wallet-withdrawal-methods">
      <legend>Moyen de reversement</legend>
      {[...PAYOUT_METHODS].reverse().sort((a,b)=>['wave','orange_money','mtn_momo','bank_transfer'].indexOf(a)-['wave','orange_money','mtn_momo','bank_transfer'].indexOf(b)).map(method=><label key={method} className="wallet-withdrawal-method">
        <input type="radio" name="wallet-withdrawal-method" disabled={method==='bank_transfer'} checked={draft.method===method} onChange={()=>select(method)}/>
        <span>{payoutMethods[method]}</span>
      </label>)}
    </fieldset>
    <p>Mobile Money · {draft.phone ? '•••• '+draft.phone.slice(-4) : 'Numéro personnel indisponible'}</p>
    <a href="/account#contact">Gérer mon numéro dans Mon compte</a>
    <p>Virement bancaire indisponible. Les retraits sont fermés.</p>
    <div className="wallet-withdrawal-actions"><button type="button" onClick={onBack}>Retour</button><button type="button" className="wallet-withdrawal-primary" disabled={!valid} onClick={onNext}>Continuer</button></div>
  </>
}
