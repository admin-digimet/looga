import { notFound } from 'next/navigation'
import HybridNavigation from '@/components/layout/HybridNavigation'
import '@/components/layout/hybrid-navigation.css'
import DashboardPreview from '@/components/dashboard/preview/DashboardPreview'

import './dashboard.css'

export const metadata = {
  title: 'Looga Pro — Dashboard Preview D17.06',
  robots: { index: false, follow: false },
}
export const dynamic = 'force-dynamic'

export default function DashboardPreviewPage() {
  // Never expose the demo in a production Vercel deployment.
  if (process.env.VERCEL_ENV === 'production' || (process.env.NODE_ENV === 'production' && process.env.VERCEL_ENV !== 'preview')) notFound()
  return <div className="looga-pro-shell"><HybridNavigation /><div className="looga-pro-content"><DashboardPreview /></div></div>
}
