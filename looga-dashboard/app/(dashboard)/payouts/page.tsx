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
  const {tab}=await searchParams
  return <LiveWalletShell key={user.id} identity={user.id} active={resolveLiveWalletTab(tab)}/>
}
