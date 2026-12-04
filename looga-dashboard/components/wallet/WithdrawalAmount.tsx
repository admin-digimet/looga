import type { WithdrawalEstimate } from '../../lib/wallet/withdrawal'
import { formatXof } from '../../lib/wallet/formatters'

const errors={empty:'Renseigne un montant.',invalid:'Saisis un montant entier strictement positif.',exceeds:'Le montant dépasse ton solde disponible.',inconsistent:'Estimation indisponible.'}
export default function WithdrawalAmount({amount,balance,estimate,onAmount,onNext}:{amount:string;balance:number;estimate:WithdrawalEstimate;onAmount:(value:string)=>void;onNext:()=>void}){
  return <>
    <p>Combien souhaites-tu retirer ? Saisis le montant brut de ton retrait.</p>
    <div className="wallet-withdrawal-field">
      <label htmlFor="wallet-withdrawal-amount">Montant du retrait (FCFA)</label>
      <input id="wallet-withdrawal-amount" type="text" inputMode="numeric" autoComplete="off" maxLength={32} value={amount} onChange={e=>onAmount(e.target.value)} aria-invalid={amount!==''&&!estimate.ok} aria-describedby="wallet-withdrawal-available wallet-withdrawal-error"/>
      <p id="wallet-withdrawal-available">Disponible : {formatXof(balance)}</p>
      <p id="wallet-withdrawal-error" className="wallet-withdrawal-error" role="status">{amount!==''&&!estimate.ok?errors[estimate.reason]:''}</p>
    </div>
    <div className="wallet-withdrawal-quick" role="group" aria-label="Montants rapides">
      {[50000,100000,250000].map(n=><button type="button" key={n} disabled={n>balance} aria-pressed={amount===String(n)} onClick={()=>onAmount(String(n))}>{formatXof(n)}</button>)}
      <button type="button" aria-pressed={amount===String(balance)} onClick={()=>onAmount(String(balance))}>Tout retirer</button>
    </div>
    <dl className="wallet-withdrawal-estimate">
      <div><dt>Montant brut</dt><dd data-testid="withdrawal-gross">{formatXof(estimate.ok?estimate.gross:null)}</dd></div>
      <div><dt>Commission estimée (8 %)</dt><dd data-testid="withdrawal-fee">{formatXof(estimate.ok?estimate.fee:null)}</dd></div>
      <div className="wallet-withdrawal-net"><dt>Montant net estimé à recevoir</dt><dd data-testid="withdrawal-net">{formatXof(estimate.ok?estimate.net:null)}</dd></div>
      <div><dt>Solde restant estimé</dt><dd data-testid="withdrawal-remaining">{formatXof(estimate.ok?estimate.remaining:null)}</dd></div>
    </dl>
    <button type="button" className="wallet-withdrawal-primary" disabled={!estimate.ok} onClick={onNext}>Continuer</button>
  </>
}
