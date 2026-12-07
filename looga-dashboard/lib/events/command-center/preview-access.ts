/** CC04.01: explicit local opt-in, never hosted or production. */
type Environment = { nodeEnv?: string; enabled?: string; vercel?: string; vercelEnv?: string }
export function isCommandCenterPreviewPath(pathname: string): boolean {
  return pathname === '/command-center-preview'
}
export function canViewCommandCenterPreview(env: Environment, hostname?: string): boolean {
  return env.nodeEnv === 'development' && env.enabled === '1'
    && env.vercel === undefined && env.vercelEnv === undefined
    && (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1')
}
