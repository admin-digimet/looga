'use client'
import {useEffect,useRef,useState} from 'react'
import type {WalletDataState} from '../../lib/wallet/types'
import {canRetry,resilienceState} from '../../lib/wallet/resilience'
import type {Connectivity} from '../../lib/wallet/resilience'

/** Connectivity is presentation-only; the existing provider retains its authorization and cancellation. */
export function useWalletResilience(state:WalletDataState,authorized:boolean,refresh:()=>void){
  const [connectivity,setConnectivity]=useState<Connectivity>('online')
  const [pending,setPending]=useState(false)
  const lock=useRef(false)
  const startState=useRef<WalletDataState|null>(null)
  const started=useRef(false)
  useEffect(()=>{
    const offline=()=>{lock.current=false;startState.current=null;started.current=false;setPending(false);setConnectivity('offline')}
    const online=()=>setConnectivity(current=>current==='offline'?'recovering':current)
    if(!navigator.onLine)offline()
    window.addEventListener('offline',offline)
    window.addEventListener('online',online)
    return()=>{window.removeEventListener('offline',offline);window.removeEventListener('online',online)}
  },[])
  useEffect(()=>{
    if(!authorized||state.state==='restricted'){
      lock.current=false;startState.current=null;started.current=false;setPending(false);return
    }
    if(!pending||state===startState.current)return
    if(state.state==='loading'||state.state==='refreshing'){started.current=true;return}
    if(state.state==='ready'||state.state==='unavailable'){
      lock.current=false;startState.current=null;started.current=false;setPending(false)
      setConnectivity(current=>current==='recovering'?'online':current)
    }
  },[state,authorized,pending])
  const safe=resilienceState(state,authorized,connectivity,pending)
  const retryAllowed=canRetry(safe,authorized,connectivity!=='offline',pending)
  function retry(){
    if(!retryAllowed||lock.current||!navigator.onLine)return
    lock.current=true;startState.current=state;started.current=false;setPending(true)
    try{refresh()}catch{lock.current=false;startState.current=null;setPending(false)}
  }
  return {state:safe,connectivity,pending,retryAllowed,retry}
}
