'use client'
import { useLayoutEffect,useRef,useState } from 'react'
import { emptyDestination,estimateWithdrawal,validateDestination } from '../../lib/wallet/withdrawal'
import { createConfirmationLock,prepareReview,simulateConfirmation } from '../../lib/wallet/withdrawal-confirmation'
import type { ConfirmationSimulation } from '../../lib/wallet/withdrawal-confirmation'
import { formatXof } from '../../lib/wallet/formatters'
import WithdrawalAmount from './WithdrawalAmount'
import WithdrawalDestination from './WithdrawalDestination'
import WithdrawalReview from './WithdrawalReview'
import WithdrawalSuccess from './WithdrawalSuccess'
import WithdrawalError from './WithdrawalError'

export default function WithdrawalFlow({balance,onClose,simulate=simulateConfirmation}:{balance:number;onClose:()=>void;simulate?:ConfirmationSimulation}){
  const [amount,setAmount]=useState('')
  const [draft,setDraft]=useState(()=>emptyDestination())
  const [step,setStep]=useState<1|2|3>(1)
  const [phase,setPhase]=useState<'review'|'submitting'|'success'|'error'>('review')
  const [consent,setConsent]=useState(false)
  const [lock]=useState(createConfirmationLock)
  const estimate=estimateWithdrawal(amount,balance)
  const destination=validateDestination(draft)
  const review=prepareReview(amount,balance,draft)
  const visibleStep=!estimate.ok?1:step===3&&!destination.ok?2:step===3&&phase!=='review'?4:step
  const heading=useRef<HTMLHeadingElement>(null)
  const go=(next:1|2|3)=>{lock.cancel();setConsent(false);setPhase('review');setStep(next)}
  // Invalidate every attempt on committed changes, before a new browser event.
  useLayoutEffect(()=>{lock.cancel();setConsent(false);setPhase('review');return ()=>lock.cancel()},[balance,amount,draft,lock])
  useLayoutEffect(()=>{heading.current?.focus()},[visibleStep,phase])
  useLayoutEffect(()=>{
    if(!estimate.ok&&step!==1){setStep(1);setDraft(emptyDestination());lock.cancel();setConsent(false);setPhase('review')}
  },[estimate.ok,step,lock])
  const close=()=>{lock.cancel();onClose()}
  const confirm=async()=>{
    // Card eligibility and opaque identity gate unmount this flow on loss of access.
    const fresh=prepareReview(amount,balance,draft)
    if(step!==3||phase!=='review')return
    const token=lock.begin(consent,fresh)
    if(token===null)return
    setPhase('submitting');setConsent(false)
    let outcome:'success'|'error'='error'
    try {if(await simulate()==='success')outcome='success'}catch{/* Generic local error only. */}
    if(lock.finish(token))setPhase(outcome)
  }
  return <section className="wallet-withdrawal" aria-labelledby="wallet-withdrawal-title" data-testid="wallet-withdrawal" data-step={visibleStep} data-phase={visibleStep===4?phase:'review'}>
    <div className="wallet-withdrawal-header"><div><h2 id="wallet-withdrawal-title" ref={heading} tabIndex={-1}>Demande de retrait</h2><p>Simulation uniquement · Aucun envoi réel</p></div><button type="button" aria-label="Fermer la demande de retrait" onClick={close}>Fermer</button></div>
    <ol className="wallet-withdrawal-steps wallet-withdrawal-steps-four" aria-label="Étapes du retrait simulé">
      <li aria-current={visibleStep===1?'step':undefined}>1. Montant</li>
      <li aria-current={visibleStep===2?'step':undefined}>2. Destination</li>
      <li aria-current={visibleStep===3?'step':undefined}>3. Récapitulatif</li>
      <li aria-current={visibleStep===4?'step':undefined}>4. Confirmation</li>
    </ol>
    {visibleStep===1?<WithdrawalAmount amount={amount} balance={balance} estimate={estimate} onAmount={setAmount} onNext={()=>{if(estimate.ok)go(2)}}/>:
      visibleStep===2&&estimate.ok?<><div className="wallet-withdrawal-note">Montant net estimé : <strong>{formatXof(estimate.net)}</strong></div><WithdrawalDestination draft={draft} onDraft={setDraft} onBack={()=>go(1)} onNext={()=>{if(estimate.ok&&destination.ok)go(3)}}/></>:
      review&&visibleStep===3?<WithdrawalReview review={review} consent={consent} onConsent={setConsent} onConfirm={()=>void confirm()} onAmount={()=>go(1)} onDestination={()=>go(2)}/>:
      review&&phase==='submitting'?<div className="wallet-withdrawal-complete"><div className="wallet-withdrawal-result" role="status"><h3>Validation simulée en cours</h3><p>Aucune demande réelle n’est transmise.</p></div><button type="button" disabled>Confirmation en cours</button></div>:
      review&&phase==='success'?<WithdrawalSuccess review={review} onClose={close}/>:
      review&&phase==='error'?<WithdrawalError onRetry={()=>go(3)} onEdit={()=>go(1)}/>:null}
    {phase!=='success'||visibleStep!==4?<button type="button" className="wallet-withdrawal-cancel" onClick={close}>Abandonner la simulation</button>:null}
  </section>
}
