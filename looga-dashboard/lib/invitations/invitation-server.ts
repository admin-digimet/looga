import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import type { NextRequest } from 'next/server'

export const secret = () => randomBytes(32).toString('hex')
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
// Only deployment metadata is trusted. Never derive activation URLs from Host.
export function invitationOrigin(){
  const configured=process.env.LOOGA_INVITE_ORIGIN
  const preview=process.env.VERCEL_ENV==='preview' && process.env.VERCEL_URL
  const origin=configured || (preview && /^[a-z0-9-]+\.vercel\.app$/i.test(preview)?'https://'+preview:'')
  return /^https:\/\/[a-z0-9.-]+$/i.test(origin)?origin:''
}
export function validRequest(req: NextRequest) {
  const origin=invitationOrigin()
  const project=process.env.NEXT_PUBLIC_SUPABASE_URL
  return !!origin &&
    (project==='https://qkmfnrwqjmecpkgbjfjk.supabase.co' ||
     project==='https://pqecuknwvwgdjjemfyjk.supabase.co') &&
    req.headers.get('origin')===origin &&
    req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()==='application/json'
}
