import type { Metadata } from 'next'
import localFont from 'next/font/local'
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

const dmSansLatin = localFont({
  src: [
    { path: '../node_modules/@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: '../node_modules/@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-dm-sans-latin',
  display: 'swap',
  preload: true,
  adjustFontFallback: false,
})

const syneLatin = localFont({
  src: [
    { path: '../node_modules/@fontsource/syne/files/syne-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../node_modules/@fontsource/syne/files/syne-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: '../node_modules/@fontsource/syne/files/syne-latin-700-normal.woff2', weight: '700', style: 'normal' },
    { path: '../node_modules/@fontsource/syne/files/syne-latin-800-normal.woff2', weight: '800', style: 'normal' },
  ],
  variable: '--font-syne-latin',
  display: 'swap',
  preload: true,
  adjustFontFallback: false,
})

export const metadata: Metadata = {
  title: 'Looga Dashboard',
  description: "Dashboard organisateur — Plateforme de billetterie Looga",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr" data-theme="looga" className={`looga-local-fonts ${dmSansLatin.variable} ${syneLatin.variable}`}>
      <body className="min-h-screen bg-base-100 font-sans antialiased">
        {children}
      </body>
    </html>
  )
}
