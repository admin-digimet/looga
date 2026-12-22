import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import { Providers } from '@/lib/providers';

const dmSans = localFont({
  variable: '--font-dm-sans',
  display: 'swap',
  src: [
    {path:'../node_modules/@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2',weight:'400'},
    {path:'../node_modules/@fontsource/dm-sans/files/dm-sans-latin-500-normal.woff2',weight:'500'},
    {path:'../node_modules/@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2',weight:'600'},
    {path:'../node_modules/@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2',weight:'700'},
  ],
});

const syne = localFont({
  variable: '--font-syne',
  display: 'swap',
  src: [
    {path:'../node_modules/@fontsource/syne/files/syne-latin-400-normal.woff2',weight:'400'},
    {path:'../node_modules/@fontsource/syne/files/syne-latin-600-normal.woff2',weight:'600'},
    {path:'../node_modules/@fontsource/syne/files/syne-latin-700-normal.woff2',weight:'700'},
    {path:'../node_modules/@fontsource/syne/files/syne-latin-800-normal.woff2',weight:'800'},
  ],
});

export const metadata: Metadata = {
  title: 'Looga — Trouvez les meilleurs événements',
  description: 'Découvrez et réservez les meilleurs événements près de chez vous.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={`${dmSans.variable} ${syne.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Providers>{children}</Providers>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
