/** Development-only, opt-in. Never expose the wallet recipe on a hosted build. */
export function canViewWalletPreview(env: {
  nodeEnv?: string
  enabled?: string
  vercel?: string
  vercelEnv?: string
}): boolean {
  return env.nodeEnv === 'development'
    && env.enabled === '1'
    && env.vercel === undefined
    && env.vercelEnv === undefined
}
