import type { Metadata } from 'next';
import type { Faq } from '../content/faq';
import { absoluteUrl, site } from './config';

export const ogImage = { url: '/og.png', width: 1200, height: 630, alt: `${site.name}: ${site.tagline}` };

export function pageMetadata({ title, description, path, absolute }: { title: string; description: string; path: string; absolute?: boolean }): Metadata {
  const full = absolute ? title : `${title} | ${site.name}`;
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: site.name, locale: 'en_NG', url: path, title: full, description, images: [ogImage] },
    twitter: { card: 'summary_large_image', title: full, description, images: [ogImage.url] },
  };
}

export const organizationLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${site.siteUrl}/#organization`,
  name: site.name,
  url: site.siteUrl,
  logo: absoluteUrl('/apple-touch-icon.png'),
  email: site.supportEmail,
  ...(site.legal.name.missing ? {} : { legalName: site.legal.name.text }),
  ...(site.legal.address.missing ? {} : { address: site.legal.address.text }),
  ...(site.social.length ? { sameAs: site.social.map((s) => s.href) } : {}),
});

export const websiteLd = () => ({
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': `${site.siteUrl}/#website`,
  name: site.name,
  url: site.siteUrl,
  inLanguage: 'en-NG',
  publisher: { '@id': `${site.siteUrl}/#organization` },
});

export const softwareLd = (offers?: Array<{ name: string; monthly_price_kobo: number }>) => ({
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: site.name,
  url: site.siteUrl,
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web',
  description: site.description,
  publisher: { '@id': `${site.siteUrl}/#organization` },
  ...(offers?.length
    ? { offers: offers.map((o) => ({ '@type': 'Offer', name: o.name, price: (o.monthly_price_kobo / 100).toFixed(2), priceCurrency: 'NGN', url: absoluteUrl('/pricing') })) }
    : {}),
});

export const faqLd = (faqs: Faq[]) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
