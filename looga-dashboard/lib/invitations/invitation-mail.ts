import {invitationOrigin} from '@/lib/invitations/invitation-server'
import 'server-only'

export function mailReady() {
  return (
    process.env.LOOGA_INVITE_FREE_MAIL === 'confirmed' &&
    !!process.env.LOOGA_INVITE_MAIL_KEY &&
    !!process.env.LOOGA_INVITE_FROM
  )
}
export async function dispatch(
  email: string,
  org: string,
  token: string,
  request: string,
): Promise<'sent' | 'failed' | 'unknown'> {
  const url = invitationOrigin() + '/auth/agent#' + token
  const escaped = org.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: 'Bearer ' + process.env.LOOGA_INVITE_MAIL_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'org05/' + request,
      },
      body: JSON.stringify({
        from: process.env.LOOGA_INVITE_FROM,
        to: [email],
        subject: 'Invitation à Looga Scan',
        text:
          org +
          ' vous invite à rejoindre son équipe de contrôle. Lien personnel valable 48 heures : ' +
          url,
        html:
          '<div style="font:16px Arial;color:#191919;background:#f7f4ed;padding:28px"><b style="font-size:28px;color:#e84900">looga.</b><h2>Rejoignez votre équipe de contrôle</h2><p>' +
          escaped +
          ' vous invite à utiliser Looga Scan.</p><p>Ce lien personnel expire dans 48 heures. Seul le dernier lien envoyé reste valable.</p><p style="padding:16px 0"><a style="background:#191919;color:#fff;padding:14px;border-radius:12px" href="' +
          url +
          '">Accepter mon invitation</a></p><p>Ne partagez pas ce lien. Ignorez ce message si vous ne reconnaissez pas cette organisation.</p></div>',
      }),
    })
    if (!r.ok) return [400, 401, 403, 422, 429].includes(r.status) ? 'failed' : 'unknown'
    const result = await r.json()
    return typeof result?.id === 'string' && result.id.length > 0 ? 'sent' : 'unknown'
  } catch {
    return 'unknown'
  }
}
