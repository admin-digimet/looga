import { NextResponse } from 'next/server'
import { requireAdmin, AdminAuthError } from '@/lib/api/admin-guard'
import { createClient } from '@/lib/supabase/server'

async function handle(request?:Request) {
  const headers={'Cache-Control':'private, no-store'}
  try {
    await requireAdmin()
    const id=request?(await request.json()).ticket:null
    if(request && (typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)))throw new AdminAuthError(400,'Requête invalide')
    const db=await createClient()
    const {data,error}=await db.rpc('payment_cases',{p_ticket:id})
    if(error)throw new AdminAuthError(error.code==='42501'?403:503,'Indisponible')
    return NextResponse.json(data,{headers})
  }catch(e){return NextResponse.json({error:'Dossier indisponible.'},{headers,status:e instanceof AdminAuthError?e.status:503})}
}
export async function GET(){return handle()}
export async function POST(request:Request){return handle(request)}
