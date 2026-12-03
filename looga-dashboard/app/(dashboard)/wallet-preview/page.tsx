import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { canViewWalletPreview } from './preview-access'
import WalletShell from '../../../components/wallet/WalletShell'
import './wallet.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = {
  title: 'Portefeuille — Looga Pro',
  robots: { index: false, follow: false },
}

export default function WalletPreviewPage() {
  if (!canViewWalletPreview({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.LOOGA_WALLET_PREVIEW,
    vercel: process.env.VERCEL,
    vercelEnv: process.env.VERCEL_ENV,
  })) notFound()

  return <WalletShell />
}
