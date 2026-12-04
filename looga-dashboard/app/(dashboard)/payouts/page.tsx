import TopNav from '@/components/layout/TopNav'
import { PayoutsClient } from './PayoutsClient'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import LiveWalletShell from '@/components/wallet/LiveWalletShell'
import { resolveWalletTab } from '@/lib/wallet/navigation'
import '../wallet-preview/wallet.css'

export default async function PayoutsPage({searchParams}:{searchParams:Promise<{tab?:string|string[]}>}) {
  if(process.env.LOOGA_WALLET_INTEGRATION === '1'){
    const supabase=await createClient()
    const {data:{user}}=await supabase.auth.getUser()
    if(!user)redirect('/login')
    const {tab}=await searchParams
    return <LiveWalletShell key={user.id} identity={user.id} active={resolveWalletTab(tab)}/>
  }
  return (
    <div className="flex flex-col h-full">
      <TopNav title="Reversements" subtitle="Demande et suivi de tes virements"/>
      <div className="flex-1 p-6 flex flex-col gap-6 overflow-y-auto"><PayoutsClient/></div>
    </div>
  )
}
