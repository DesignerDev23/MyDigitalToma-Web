import type { MetadataRoute } from 'next';
import { featureSlugs } from '../content/features';
import { guides } from '../content/help';
import { solutionSlugs } from '../content/solutions';
import { absoluteUrl, site } from '../lib/config';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    ...['/features', '/solutions', '/pricing', '/how-it-works', '/help', '/about', '/security', '/contact'],
    ...featureSlugs.map((s) => `/features/${s}`),
    ...solutionSlugs.map((s) => `/solutions/${s}`),
    ...guides.map((g) => `/help/${g.slug}`),
    '/privacy',
    '/terms',
    '/cookies',
  ];
  return [{ url: site.siteUrl, priority: 1 }, ...paths.map((p) => ({ url: absoluteUrl(p), priority: 0.7 }))];
}
