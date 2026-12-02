import { notFound, redirect } from 'next/navigation'

export const dynamic = 'force-dynamic'

export default function DashboardPage() {
  // Synthetic data must never be exposed by a production deployment.
  const featurePreview = process.env.VERCEL_ENV === 'preview' &&
    process.env.VERCEL_GIT_COMMIT_REF === 'feature/pro-event-studio'
  const localDevelopment = process.env.NODE_ENV === 'development' &&
    !process.env.VERCEL_ENV

  if (!featurePreview && !localDevelopment) notFound()
  redirect('/dashboard-preview')
}
