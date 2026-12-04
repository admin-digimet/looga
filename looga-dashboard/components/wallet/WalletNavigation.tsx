'use client'

import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { WALLET_TABS, walletTabHref } from '../../lib/wallet/navigation'
import type { WalletTab } from '../../lib/wallet/types'

const paths: Record<WalletTab, string> = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  transactions: 'M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4',
  payouts: 'M3 5h18v14H3zM7 12h.01M17 12h.01M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  accounts: 'M3 10 12 4l9 6M5 10h14M6 11v7m6-7v7m6-7v7M3 20h18',
  documents: 'M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6',
}

export default function WalletNavigation({ active, live = false }: { active: WalletTab; live?: boolean }) {
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    const container = nav.current
    const link = container?.querySelector('[aria-current="page"]')
    if (!container || !link) return
    const parent = container.getBoundingClientRect()
    const child = link.getBoundingClientRect()
    // Scroll only the navigation, never the document or the common header.
    if (child.left < parent.left + 4) container.scrollLeft += child.left - parent.left - 4
    else if (child.right > parent.right - 4) container.scrollLeft += child.right - parent.right + 4
  }, [active])

  return (
    <nav ref={nav} className="wallet-navigation" aria-label="Navigation du portefeuille">
      {WALLET_TABS.map(tab => (
        <Link key={tab.id} href={live ? (tab.id === 'overview' ? '/payouts' : '/payouts?tab=' + tab.id) : walletTabHref(tab.id)} prefetch={false} scroll={false}
          className="wallet-nav-link" aria-current={active === tab.id ? 'page' : undefined}>
          <svg aria-hidden="true" focusable="false" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d={paths[tab.id]} />
          </svg>
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
