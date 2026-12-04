'use client'
import { useEffect,useRef,useState } from 'react'
import { emptyDestination,estimateWithdrawal,validateDestination } from '../../lib/wallet/withdrawal'
import { payoutMethods } from '../../lib/wallet/payout-history'
import { formatXof } from '../../lib/wallet/formatters'
import WithdrawalAmount from './WithdrawalAmount'
import WithdrawalDestination from './WithdrawalDestination'

export default function WithdrawalFlow({balance,onClose}:{balance:number;onClose:()=>void}){
  const [amount,setAmount]=useState('')
  const [draft,setDraft]=useState(()=>emptyDestination())
  const [step,setStep]=useState<1|2|3>(1)
  const estimate=estimateWithdrawal(amount,balance)
  const destination=validateDestination(draft)
  const visibleStep=!estimate.ok?1:step===3&&!destination.ok?2:step
  const heading=useRef<HTMLHeadingElement>(null)
  useEffect(()=>{heading.current?.focus()},[visibleStep])
  useEffect(()=>{
    if(!estimate.ok&&step!==1){setStep(1);setDraft(emptyDestination())}
  },[estimate.ok,step])
  return <section className="wallet-withdrawal" aria-labelledby="wallet-withdrawal-title" data-testid="wallet-withdrawal" data-step={visibleStep}>
    <div className="wallet-withdrawal-header"><div><h2 id="wallet-withdrawal-title" ref={heading} tabIndex={-1}>Demande de retrait</h2><p>Préparation uniquement · Simulation</p></div><button type="button" aria-label="Fermer la demande de retrait" onClick={onClose}>Fermer</button></div>
    <ol className="wallet-withdrawal-steps" aria-label="Étapes de préparation">
      <li aria-current={visibleStep===1?'step':undefined}>1. Montant</li>
      <li aria-current={visibleStep===2?'step':undefined}>2. Destination</li>
      <li aria-current={visibleStep===3?'step':undefined}>3. Brouillon</li>
    </ol>
    {visibleStep===1?<WithdrawalAmount amount={amount} balance={balance} estimate={estimate} onAmount={setAmount} onNext={()=>{if(estimate.ok)setStep(2)}}/>:
      visibleStep===2&&estimate.ok?<><div className="wallet-withdrawal-note">Montant net estimé : <strong>{formatXof(estimate.net)}</strong></div><WithdrawalDestination draft={draft} onDraft={setDraft} onBack={()=>setStep(1)} onNext={()=>{if(estimate.ok&&destination.ok)setStep(3)}}/></>:
      estimate.ok&&destination.ok?<div className="wallet-withdrawal-complete">
        <h3>Préparation terminée</h3><p>Le brouillon est prêt pour le futur récapitulatif R23.13.</p>
        <dl className="wallet-withdrawal-estimate"><div><dt>Montant brut</dt><dd>{formatXof(estimate.gross)}</dd></div><div><dt>Destination</dt><dd>{payoutMethods[destination.method]}</dd></div><div><dt>Coordonnées masquées</dt><dd>{destination.masked}</dd></div></dl>
        <p className="wallet-withdrawal-note">Aucune demande envoyée. Aucun fonds débité.</p>
        <button type="button" disabled>Confirmer le retrait — R23.13</button>
        <button type="button" onClick={()=>setStep(2)}>Modifier la destination</button>
      </div>:null}
    <button type="button" className="wallet-withdrawal-cancel" onClick={onClose}>Abandonner la simulation</button>
  </section>
}
