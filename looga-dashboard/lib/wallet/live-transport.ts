import { createPreviewWalletProvider, type WalletPreviewTransport, type WalletProvider } from './provider'
import { isMaskedLiveDestination } from './live-mvp'
import { validatePayoutsResponse } from './validation'

// Same-origin authenticated read. The server supplies a minimized DTO, never a full destination or note.
export const livePayoutTransport: WalletPreviewTransport = async (_identity, signal) => {
  const response = await fetch('/api/wallet', {
    method:'GET', credentials:'same-origin', cache:'no-store', signal,
    headers:{Accept:'application/json'},
  })
  if(response.status===401||response.status===403)return {kind:'restricted'}
  if(!response.ok)return {kind:'unavailable'}
  return {kind:'ok',payload:await response.json()}
}

// Reuse the existing validated adapter; enrich only an independently validated masked suffix.
// Per-load map prevents cross-identity or concurrent-load leakage.
export const liveWalletProvider:WalletProvider={
  async load(identity,signal){
    const masks=new Map<string,string|null>()
    const provider=createPreviewWalletProvider(async(id,abort)=>{
      const result=await livePayoutTransport(id,abort)
      if(result.kind!=='ok')return result
      const checked=validatePayoutsResponse(result.payload)
      if(!checked.ok)return {kind:'unavailable'}
      const raw=(result.payload as {requests:Array<{masked_destination?:unknown}>}).requests
      for(const [i,r] of checked.value.requests.entries()){
        if(r.phone_number!==null||r.bank_details!==null||r.admin_note!==null)return {kind:'unavailable'}
        const mask=raw[i]?.masked_destination
        masks.set(r.id,isMaskedLiveDestination(mask)?mask:null)
      }
      return result
    })
    const result=await provider.load(identity,signal)
    if(result.kind!=='ready')return result
    return {...result,data:{...result.data,payouts:result.data.payouts.map(p=>({...p,maskedDestination:masks.get(p.id)??null,note:null}))}}
  },
}
