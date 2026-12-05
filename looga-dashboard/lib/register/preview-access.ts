/** Explicit local-only opt-in. Hosted and production builds fail closed. */
type PreviewEnvironment = {
  nodeEnv?: string
  enabled?: string
  vercel?: string
  vercelEnv?: string
}

export function isRegisterPreviewPath(pathname: string): boolean {
  return pathname === '/register-preview'
}

export function canViewRegisterPreview(env: PreviewEnvironment, hostname?: string): boolean {
  return env.nodeEnv === 'development'
    && env.enabled === '1'
    && env.vercel === undefined
    && env.vercelEnv === undefined
    && (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]' || hostname === '::1')
}
