// E14.01 — fail closed outside local development or the named Vercel preview.
export function canViewEventsPreview(env: { nodeEnv?: string; vercelEnv?: string; branch?: string }): boolean {
  if (env.vercelEnv === 'production') return false
  if (env.vercelEnv === 'preview') return env.branch === 'feature/pro-event-studio'
  return !env.vercelEnv && env.nodeEnv === 'development'
}
