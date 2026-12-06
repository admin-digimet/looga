import type { Metadata } from 'next'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/600.css'
import '@fontsource/dm-sans/700.css'
import '@fontsource/syne/400.css'
import '@fontsource/syne/600.css'
import '@fontsource/syne/700.css'
import '@fontsource/syne/800.css'
import './fonts.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Looga Dashboard',
  description: "Dashboard organisateur — Plateforme de billetterie Looga",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" data-theme="looga" className="looga-local-fonts">
      <head>
        <link rel="preload" as="font" type="font/woff2" href="/fonts/organizer/dm-sans-5.3.0-latin-400-normal.woff2" crossOrigin="anonymous" />
        <link rel="preload" as="font" type="font/woff2" href="/fonts/organizer/syne-5.2.6-latin-700-normal.woff2" crossOrigin="anonymous" />
        <link rel="preload" as="font" type="font/woff2" href="/fonts/organizer/syne-5.2.6-latin-800-normal.woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-base-100 font-sans antialiased">
        {children}
      </body>
    </html>
  )
}
