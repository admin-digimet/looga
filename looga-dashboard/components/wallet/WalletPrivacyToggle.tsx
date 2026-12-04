'use client'
import {usePrivacy} from './WalletPrivacyProvider'
export default function WalletPrivacyToggle(){
  const {hidden,toggle,authorized}=usePrivacy()
  return <div className="wallet-privacy-control">
    <button type="button" className="wallet-privacy-toggle" data-testid="wallet-privacy-toggle" aria-label="Mode confidentialité" aria-pressed={hidden} disabled={!authorized} onClick={toggle}>
      <svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>{hidden&&<path d="M3 3l18 18"/>}</svg>
      <span>{hidden?'Afficher les informations':'Masquer les informations'}</span>
    </button>
    <p role="status" data-testid="wallet-privacy-status">{hidden?'Mode confidentialité activé':'Mode confidentialité désactivé'}</p>
  </div>
}
