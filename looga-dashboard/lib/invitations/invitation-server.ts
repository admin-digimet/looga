import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import type { NextRequest } from 'next/server'

export const secret = () => randomBytes(32).toString('hex')
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export function validRequest(req: NextRequest) {
  const origin = process.env.LOOGA_INVITE_ORIGIN
  return (
    !!origin &&
    process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://qkmfnrwqjmecpkgbjfjk.supabase.co' &&
    /^https:\/\/[a-z0-9.-]+$/i.test(origin) &&
    req.headers.get('origin') === origin &&
    req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json'
  )
}
