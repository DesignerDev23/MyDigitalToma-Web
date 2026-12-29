import { UIProvider } from '@mdt/ui';
import { themeBootScript } from '@mdt/ui/theme-boot';
import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { PageTracker } from '../components/app-links';
import { ConsentBanner } from '../components/consent';
import { Footer } from '../components/footer';
import { Header } from '../components/header';
import { JsonLd } from '../components/json-ld';
import { site } from '../lib/config';
import { ogImage, organizationLd, websiteLd } from '../lib/seo';
import './globals.css';

export const metadata: Metadata = {
  metadataBase: new URL(site.siteUrl),
  title: { default: `${site.name}: ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  openGraph: { type: 'website', siteName: site.name, locale: 'en_NG', images: [ogImage] },
  twitter: { card: 'summary_large_image', images: [ogImage.url] },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG" suppressHydrationWarning>
      <head>
        <script>{themeBootScript}</script>
      </head>
      <body className="flex flex-col">
        <UIProvider>
          <a href="#main" className="skip-link">
            Skip to content
          </a>
          <Header />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <Footer />
          <ConsentBanner />
          <PageTracker />
        </UIProvider>
        <JsonLd data={organizationLd()} />
        <JsonLd data={websiteLd()} />
      </body>
    </html>
  );
}
