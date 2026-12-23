'use client'

import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { createEventTickets, canChooseTicket, ticketMoney } from '@looga/event-ui'
import { useAuthStore } from '@/lib/store/authStore'
import { useInitFreeTicket } from '@/hooks/usePurchase'
import { cartKey, resumeKey, quoteTickets, startTicketHold, finishTicketHold, confirmFreeHold, reserveFreeTickets,
  type CartItem, type TicketQuote, type TicketSimulation } from '@/lib/api/advanced-ticketing'
import type { Event, TicketType } from '@/types'

const { TicketCard, TicketSummary } = createEventTickets(React)
type Step = 'select' | 'review' | 'simulation'
export function TicketModal({ event, onClose, initialTicketId }: {event:Event;onClose:()=>void;initialTicketId?:string|null}) {
  const router=useRouter()
  const {isAuthenticated,logout,user}=useAuthStore()
  const free=useInitFreeTicket()
  const [quantities,setQuantities]=useState<Record<string,number>>({})
  const [ready,setReady]=useState(false)
  const [step,setStep]=useState<Step>('select')
  const [quote,setQuote]=useState<TicketQuote|null>(null)
  const [accepted,setAccepted]=useState(false)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [sim,setSim]=useState<TicketSimulation|null>(null)
  const [clockOffset,setClockOffset]=useState(0)
  const [now,setNow]=useState(0)
  const lock=useRef(false)
  const limit=event.ticketTypes.find(t=>t.orderLimit!==undefined)?.orderLimit??10
  const selected=event.ticketTypes.filter(t=>(quantities[t.id]??0)>0&&canChooseTicket(t))
  const items:CartItem[]=selected.map(t=>({id:t.id,quantity:quantities[t.id]})).sort((a,b)=>a.id.localeCompare(b.id))
  const count=items.reduce((n,x)=>n+x.quantity,0)
  const hasOffers=event.ticketTypes.some(t=>t.maxPerOrder!==undefined)
  const paid=selected.some(t=>t.price>0)
  const simulation=paid

  useEffect(()=>{
    let saved:Record<string,number>={}
    try { saved=JSON.parse(sessionStorage.getItem(cartKey(event.id))||'{}') } catch {}
    const next:Record<string,number>={}
    let remaining=limit
    for(const t of event.ticketTypes) {
      if(!canChooseTicket(t))continue
      const n=Number(saved[t.id]??0)
      if(Number.isSafeInteger(n)&&n>0){next[t.id]=Math.min(n,t.maxPerOrder??t.stock,remaining);remaining-=next[t.id]}
    }
    if(!Object.values(next).some(Boolean)&&initialTicketId&&event.ticketTypes.some(t=>t.id===initialTicketId&&canChooseTicket(t)))next[initialTicketId]=1
    setQuantities(next);setReady(true)
  // A new event opens a new cart.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[event.id])
  useEffect(()=>{if(ready)try{sessionStorage.setItem(cartKey(event.id),JSON.stringify(quantities))}catch{}},[ready,quantities,event.id])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!lock.current)onClose()}
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)
  },[onClose])
  useEffect(()=>{
    if(step!=='simulation')return
    const timer=window.setInterval(()=>setNow(Date.now()+clockOffset),1000)
    return()=>window.clearInterval(timer)
  },[step,clockOffset])

  const simulationKey=()=> 'looga-ticket-hold:'+user?.id+':'+event.id+':'+JSON.stringify(items)
  function showSimulation(result:TicketSimulation) {
    const offset=Date.parse(result.serverNow)-Date.now()
    setClockOffset(offset);setNow(Date.now()+offset);setSim(result);setQuote(result.quote);setStep('simulation')
  }
  async function resolveSimulation(outcome:'active'|'confirmed_sim'|'failed'|'cancelled') {
    if(!sim||lock.current)return
    lock.current=true;setBusy(true);setError('')
    try{showSimulation(await finishTicketHold(sim.reservation_id,outcome))}
    catch(e){setError(e instanceof Error?e.message:'Simulation indisponible.')}
    finally{lock.current=false;setBusy(false)}
  }

  function change(t:TicketType,n:number) {
    const current=quantities[t.id]??0
    const max=Math.min(t.maxPerOrder??Math.min(t.stock,1),limit-count+current)
    setQuantities(prev=>({...prev,[t.id]:Math.max(0,Math.min(max,n))}))
    setQuote(null);setAccepted(false);setError('')
  }
  async function review() {
    if(!count||lock.current)return
    lock.current=true;setBusy(true);setError('')
    try {
      if(hasOffers)setQuote(await quoteTickets(event.id,items))
      setStep('review')
    } catch(e){setError(e instanceof Error?e.message:'Panier indisponible.')}
    finally{lock.current=false;setBusy(false)}
  }
  function signIn() {
    try{sessionStorage.setItem(resumeKey(event.id),'1')}catch{}
    router.push('/auth/login?redirect='+encodeURIComponent('/events/'+event.id))
  }
  async function confirm() {
    if(!accepted||lock.current||!count)return
    if(!isAuthenticated){signIn();return}
    lock.current=true;setBusy(true);setError('')
    try {
      if(hasOffers) {
        const key=simulationKey()
        let intent=sessionStorage.getItem(key)
        if(!intent){intent=crypto.randomUUID();sessionStorage.setItem(key,intent)}
        let hold:TicketSimulation
        try {hold=await startTicketHold(event.id,items,intent)}
        catch(e) {
          // A database without the additive RPC still supports the existing free flow.
          if(!paid&&(e as {code?:string}).code==='PGRST202') {
            await reserveFreeTickets(event.id,items,intent)
            sessionStorage.removeItem(key);sessionStorage.removeItem(cartKey(event.id));sessionStorage.removeItem(resumeKey(event.id))
            onClose();router.push('/tickets');return
          }
          throw e
        }
        if(simulation){showSimulation(hold);return}
        if(hold.state!=='active'&&hold.state!=='consumed'){
          sessionStorage.removeItem(key)
          throw new Error('Réservation expirée. Réessaie.')
        }
        await confirmFreeHold(hold.reservation_id)
        sessionStorage.removeItem(key)
      } else {
        if(paid)throw new Error('Paiement réel indisponible pour ce panier.')
        if(count!==1||selected.length!==1)throw new Error('Ce parcours ne prend pas en charge ce panier.')
        await free.mutateAsync({eventId:event.id,ticketTypeId:selected[0].id,quantity:1})
      }
      sessionStorage.removeItem(cartKey(event.id));sessionStorage.removeItem(resumeKey(event.id))
      onClose();router.push('/tickets')
    } catch(e) {
      if((e as {status?:number})?.status===401){await logout();signIn()}
      else setError(e instanceof Error?e.message:'Réservation indisponible.')
    } finally {lock.current=false;setBusy(false)}
  }
  const remaining=sim?Math.max(0,Math.ceil((Date.parse(sim.expiresAt)-now)/1000)):0
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 sm:items-center sm:px-4"
    onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose()}}>
    <div role="dialog" aria-modal="true" aria-label="Choix des billets"
      className="looga-event-theme flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[24px] border border-[#4A3657] bg-[#160B23] text-white shadow-2xl sm:max-w-xl sm:rounded-[24px]">
      <header className="flex items-center justify-between border-b border-[#3F2C4C] px-5 py-4">
        <div><h2 className="font-heading text-xl font-extrabold">Obtenir des billets</h2><p className="text-xs text-[#BDAFC8]">{event.name}</p></div>
        <button type="button" onClick={onClose} disabled={busy} aria-label="Fermer"><X className="h-5 w-5"/></button>
      </header>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {step==='select' ? <>
          <h3 className="font-bold">Choisis tes billets</h3>
          {event.ticketTypes.map(t=><TicketCard key={t.id} ticket={t} quantity={quantities[t.id]??0}
            disabled={busy} onQuantity={n=>change(t,n)}/>)}
          <TicketSummary tickets={event.ticketTypes} quantities={quantities}/>
        </> : step==='review' ? <>
          <button type="button" className="text-sm text-[#FF5C1A]" disabled={busy} onClick={()=>{setStep('select');setAccepted(false)}}>Modifier mes billets</button>
          <h3 className="font-bold">Récapitulatif</h3>
          {quote ? <div className="space-y-2 rounded-xl bg-[#251731] p-4">
            {quote.lines.map(l=><p key={l.id}>{event.ticketTypes.find(t=>t.id===l.id)?.name} × {l.quantity} · {ticketMoney(l.unitPrice*l.quantity)}</p>)}
            <p>Frais acheteur · {ticketMoney(quote.buyerFee)}</p>
            <strong>Total · {ticketMoney(quote.total)}</strong>
          </div> : <TicketSummary tickets={event.ticketTypes} quantities={quantities}/>}
          {simulation&&<p className="text-sm text-[#BDAFC8]">Les places seront réservées temporairement pour la simulation. Aucun paiement ne sera effectué.</p>}
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/>
            J’accepte les conditions de réservation.</label>
        </> : <>
          <h3 className="font-bold">Simulation de réservation</h3>
          <p>Les places sont bloquées temporairement. Aucun paiement ni billet payant ne sera émis.</p>
          <p role="status">{sim?.state==='confirmed_sim'?'Confirmation simulée':sim?.state==='failed'?'Échec simulé':
            sim?.state==='cancelled'?'Réservation annulée':
            sim?.state==='expired'||!remaining?'Simulation expirée':String(Math.floor(remaining/60)).padStart(2,'0')+':'+String(remaining%60).padStart(2,'0')}</p>
          {quote&&<p>Total simulé · {ticketMoney(quote.total)}</p>}
          {sim?.state==='active'&&remaining>0&&<div className="flex flex-wrap gap-3">
            {(['active','confirmed_sim','failed','cancelled'] as const).map((s,i)=><button type="button" key={s} disabled={busy}
              className="rounded-lg border border-[#493752] px-3 py-2" onClick={()=>void resolveSimulation(s)}>
              {['En attente','Confirmer la simulation','Simuler un échec','Annuler la réservation'][i]}</button>)}
          </div>}
          {sim&&(sim.state!=='active'||!remaining)&&<button type="button" className="text-[#FF5C1A]"
            onClick={()=>{sessionStorage.removeItem(simulationKey());setSim(null);setAccepted(false);setStep('review')}}>Nouvelle simulation</button>}
          <button type="button" className="text-[#FF5C1A]" onClick={()=>setStep('select')}>Retour au panier</button>
        </>}
        {error&&<p role="alert" className="text-sm text-red-300">{error}</p>}
      </div>
      {step!=='simulation'&&<footer className="border-t border-[#493752] p-5">
        <button type="button" className="w-full rounded-xl bg-[#FF5C1A] px-4 py-3 font-bold disabled:opacity-45"
          disabled={busy||!count||(step==='review'&&!accepted)} onClick={()=>void (step==='select'?review():confirm())}>
          {busy?'Vérification…':step==='select'?'Vérifier le panier':!isAuthenticated?'Se connecter pour continuer':
            simulation?'Simuler la réservation':paid?'Continuer vers le paiement':'Confirmer la réservation gratuite'}
        </button>
      </footer>}
    </div>
  </div>
}
