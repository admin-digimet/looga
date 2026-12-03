import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { canViewWalletPreview } from './preview-access'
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

  return (
    <div className="looga-wallet">
      <header className="wallet-foundation-header">
        <h1>Portefeuille</h1>
        <p>Ton centre financier Looga.</p>
      </header>
      <section className="wallet-foundation-panel" aria-labelledby="wallet-foundation-title">
        <h2 id="wallet-foundation-title">Informations financières indisponibles</h2>
        <p>Aucune donnée financière n’est chargée dans cet espace.</p>
      </section>
    </div>
  )
}
