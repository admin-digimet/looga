'use client'
import {useEffect,useLayoutEffect,useState} from 'react'
import {PRIVACY_KEY,privacyPreference} from '../../lib/wallet/privacy'

// Memory only: never serialize the opaque scope. A full reload cannot prove a
// previous scope, so a saved reveal preference alone cannot authorize display.
let lastScope:string|null=null
function save(hidden:boolean){try{sessionStorage.setItem(PRIVACY_KEY,String(hidden))}catch{/* Storage is optional. */}}
function saved(){try{return sessionStorage.getItem(PRIVACY_KEY)}catch{return null}}
export function useWalletPrivacy(scopeKey:string,authorized:boolean){
  const [choice,setChoice]=useState({scopeKey,authorized,hidden:true})
  const matches=choice.scopeKey===scopeKey&&choice.authorized===authorized
  const hidden=!authorized||!matches||choice.hidden
  useLayoutEffect(()=>{
    const same=lastScope===scopeKey&&authorized
    const next=privacyPreference(saved(),same)
    lastScope=authorized?scopeKey:null
    setChoice({scopeKey,authorized,hidden:next})
    save(next)
  },[scopeKey,authorized])
  useEffect(()=>{
    const reset=()=>{lastScope=null;save(true);setChoice({scopeKey,authorized,hidden:true})}
    const restore=(event:PageTransitionEvent)=>{if(event.persisted)reset()}
    window.addEventListener('pagehide',reset)
    window.addEventListener('pageshow',restore)
    return()=>{window.removeEventListener('pagehide',reset);window.removeEventListener('pageshow',restore)}
  },[scopeKey,authorized])
  function toggle(){
    if(!authorized)return
    const next=!hidden
    lastScope=scopeKey
    setChoice({scopeKey,authorized,hidden:next})
    save(next)
  }
  return {hidden,toggle,authorized}
}
