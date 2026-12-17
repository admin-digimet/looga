import {Center,InboxProvider} from '@/components/notifications/Inbox'
import {createClient} from '@/lib/supabase/server'
import {redirect} from 'next/navigation'
export default async function Page(){
 const db=await createClient()
 const {data:{user}}=await db.auth.getUser()
 if(!user)redirect('/auth/personal')
 const {data}=await db.from('profiles').select('role,is_active').eq('id',user.id).single()
 if(!data?.is_active||data.role!=='staff')redirect('/auth/personal')
 return <InboxProvider uid={user.id} agent><Center/></InboxProvider>
}
