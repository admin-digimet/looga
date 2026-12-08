/** T02.01 — explicit opt-in, local development only. */
type Environment = { nodeEnv?: string; enabled?: string; vercel?: string; vercelEnv?: string }

export function isTeamPreviewPath(pathname: string): boolean {
  return pathname === '/team-preview'
}

function localHostname(hostname: string | undefined): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1' ||
    hostname === '[::1]' || hostname === '::1'
}

/** Do not trust forwarded host headers. Require a literal loopback Host. */
export function canViewTeamPreview(env: Environment, hostname?: string, hostHeader?: string | null): boolean {
  return env.nodeEnv === 'development' && env.enabled === '1' &&
    env.vercel === undefined && env.vercelEnv === undefined &&
    localHostname(hostname) && typeof hostHeader === 'string' &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?$/.test(hostHeader)
}
