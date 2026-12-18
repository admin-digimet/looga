import {mobileSnapshot} from '@/lib/wallet/mobile-destination'
import {authorizeFinancial} from '@/lib/financial-server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import LiveWalletShell from '@/components/wallet/LiveWalletShell'
import { resolveLiveWalletTab } from '@/lib/wallet/live-mvp'
import '../wallet-preview/wallet.css'

export const dynamic = 'force-dynamic'

export default async function PayoutsPage({searchParams}:{searchParams:Promise<{tab?:string|string[]}>}) {
  const supabase=await createClient()
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)redirect('/login')
  const context=await authorizeFinancial("financial.read").catch(()=>null)
  if(!context||context.actor.uid!==user.id)return <p role="alert">Portefeuille indisponible ou accès restreint.</p>
  const contact = await supabase.rpc('auth01_contact')
  const destination = contact.error ? null : mobileSnapshot(contact.data)
  const {tab}=await searchParams
  return <LiveWalletShell destination={destination ? "•••• "+destination.phone.slice(-4) : null} key={user.id+context.actor.org.id} org={context.actor.org.id} identity={user.id} active={resolveLiveWalletTab(tab)}/>
}
