import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { canViewWalletPreview } from './preview-access'
import WalletShell from '../../../components/wallet/WalletShell'
import { resolveWalletTab } from '../../../lib/wallet/navigation'
import WalletStyles from './WalletStyles'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Portefeuille — Looga Pro',
  robots: { index: false, follow: false },
}

export default async function WalletPreviewPage({ searchParams }: {
  searchParams: Promise<{ tab?: string | string[] }>
}) {
  if (!canViewWalletPreview({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.LOOGA_WALLET_PREVIEW,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  })) notFound()

  const { tab } = await searchParams
  return <><WalletStyles/><WalletShell active={resolveWalletTab(tab)} /></>
}
