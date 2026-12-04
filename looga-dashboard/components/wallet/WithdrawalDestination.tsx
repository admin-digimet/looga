import { PAYOUT_METHODS } from '../../lib/wallet/types'
import type { PayoutMethod } from '../../lib/wallet/types'
import type { DestinationDraft } from '../../lib/wallet/withdrawal'
import { emptyDestination,validateDestination } from '../../lib/wallet/withdrawal'
import { payoutMethods } from '../../lib/wallet/payout-history'

export default function WithdrawalDestination({draft,onDraft,onBack,onNext}:{draft:DestinationDraft;onDraft:(value:DestinationDraft)=>void;onBack:()=>void;onNext:()=>void}){
  const valid=validateDestination(draft).ok
  const select=(method:PayoutMethod)=>{if(method!==draft.method)onDraft(emptyDestination(method))}
  return <>
    <p>Où souhaites-tu recevoir tes fonds ?</p>
    <fieldset className="wallet-withdrawal-methods">
      <legend>Moyen de reversement</legend>
      {[...PAYOUT_METHODS].reverse().sort((a,b)=>['wave','orange_money','mtn_momo','bank_transfer'].indexOf(a)-['wave','orange_money','mtn_momo','bank_transfer'].indexOf(b)).map(method=><label key={method} className="wallet-withdrawal-method">
        <input type="radio" name="wallet-withdrawal-method" checked={draft.method===method} onChange={()=>select(method)}/>
        <span>{payoutMethods[method]}</span>
      </label>)}
    </fieldset>
    {draft.method==='bank_transfer'?<>
      <div className="wallet-withdrawal-field"><label htmlFor="wallet-withdrawal-holder">Nom du titulaire</label><input id="wallet-withdrawal-holder" autoComplete="off" maxLength={120} value={draft.holder} onChange={e=>onDraft({...draft,holder:e.target.value})}/></div>
      <div className="wallet-withdrawal-field"><label htmlFor="wallet-withdrawal-bank">Nom de la banque</label><input id="wallet-withdrawal-bank" autoComplete="off" maxLength={120} value={draft.bank} onChange={e=>onDraft({...draft,bank:e.target.value})}/></div>
      <div className="wallet-withdrawal-field"><label htmlFor="wallet-withdrawal-account">Numéro de compte</label><input id="wallet-withdrawal-account" autoComplete="off" maxLength={80} value={draft.account} onChange={e=>onDraft({...draft,account:e.target.value})}/></div>
    </>:<div className="wallet-withdrawal-field"><label htmlFor="wallet-withdrawal-phone">Numéro de téléphone</label><input id="wallet-withdrawal-phone" type="tel" inputMode="tel" autoComplete="off" maxLength={40} value={draft.phone} onChange={e=>onDraft({...draft,phone:e.target.value})}/></div>}
    <p role="status">{valid?'Format de saisie accepté. Compte non vérifié.':'Renseigne des coordonnées au format attendu.'}</p>
    <p className="wallet-withdrawal-note">Simulation uniquement. Utilise des coordonnées fictives, jamais de véritables coordonnées bancaires.</p>
    <div className="wallet-withdrawal-actions"><button type="button" onClick={onBack}>Retour</button><button type="button" className="wallet-withdrawal-primary" disabled={!valid} onClick={onNext}>Continuer</button></div>
  </>
}
