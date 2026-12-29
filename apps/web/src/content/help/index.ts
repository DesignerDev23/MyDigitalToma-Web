import type { Glyph } from '../../components/icons';

export interface Guide {
  slug: 'getting-started' | 'search-words' | 'sources' | 'reports' | 'billing';
  title: string;
  summary: string;
  icon: Glyph;
  headings: Array<{ id: string; title: string; keywords: string }>;
}

export const guides: Guide[] = [
  {
    slug: 'getting-started',
    title: 'Getting started',
    summary: 'Create an account, set up a workspace and review your first mentions.',
    icon: 'help',
    headings: [
      { id: 'create-your-account', title: 'Create your account', keywords: 'signup sign up register password verify email login referral' },
      { id: 'set-up-your-workspace', title: 'Set up your workspace', keywords: 'onboarding brand profile setup timezone' },
      { id: 'run-your-first-search', title: 'Run your first search', keywords: 'collect now collection frequency search for mentions' },
      { id: 'review-mentions', title: 'Review mentions', keywords: 'filter bookmark tag sentiment correct analysis ai' },
      { id: 'set-up-alerts', title: 'Set up alerts', keywords: 'alert watched word negative spike threshold notification email' },
      { id: 'invite-your-team', title: 'Invite your team', keywords: 'team member invite role owner admin analyst viewer seat' },
      { id: 'protect-your-account', title: 'Protect your account', keywords: 'two-factor 2fa totp sessions sign out security delete download data' },
    ],
  },
  {
    slug: 'search-words',
    title: 'Search words',
    summary: 'Choose Track and Exclude words that bring back the right mentions.',
    icon: 'search',
    headings: [
      { id: 'track-and-exclude', title: 'Track and Exclude', keywords: 'keyword keywords include exclude phrase' },
      { id: 'choosing-good-words', title: 'Choosing good words', keywords: 'keywords brand spelling hashtag noise' },
      { id: 'editing-and-advanced-options', title: 'Editing and advanced options', keywords: 'exact phrase language country edit delete keyword' },
      { id: 'limits', title: 'Limits', keywords: 'limit quota search words allowance' },
      { id: 'competitor-phrases', title: 'Competitor phrases', keywords: 'competitor competitors share of voice net sentiment' },
    ],
  },
  {
    slug: 'sources',
    title: 'Sources',
    summary: 'News, RSS and social sources, and how smart search fits in.',
    icon: 'monitoring',
    headings: [
      { id: 'available-sources', title: 'Available sources', keywords: 'news google news youtube x twitter rss' },
      { id: 'source-status', title: 'Source status', keywords: 'not set up yet status error limited locked' },
      { id: 'rss-feeds', title: 'RSS feeds', keywords: 'rss feed url' },
      { id: 'facebook-and-instagram', title: 'Facebook and Instagram', keywords: 'facebook pages instagram hashtag' },
      { id: 'smart-search-and-tiktok', title: 'Smart search and TikTok', keywords: 'smart search tiktok found by search credits' },
      { id: 'coverage', title: 'Coverage', keywords: 'coverage missing mentions partial' },
    ],
  },
  {
    slug: 'reports',
    title: 'Reports and exports',
    summary: 'Monthly PDF reports, spreadsheet exports and on-demand briefings.',
    icon: 'reports',
    headings: [
      { id: 'monthly-pdf-reports', title: 'Monthly PDF reports', keywords: 'pdf report monthly automatic email' },
      { id: 'exports', title: 'Exports', keywords: 'csv xlsx excel spreadsheet export download columns' },
      { id: 'briefings', title: 'Briefings', keywords: 'briefing summary ai on demand' },
      { id: 'insights', title: 'Insights', keywords: 'dashboard insights charts trend' },
    ],
  },
  {
    slug: 'billing',
    title: 'Billing',
    summary: 'Plans, Paystack payments, add-ons, invoices and cancellation.',
    icon: 'billing',
    headings: [
      { id: 'choosing-a-plan', title: 'Choosing a plan', keywords: 'plan paystack payment pay coupon upgrade change' },
      { id: 'usage-and-allowances', title: 'Usage and allowances', keywords: 'usage quota reset limit credit seats' },
      { id: 'add-ons', title: 'Add-ons', keywords: 'addon add-on pack extra' },
      { id: 'invoices-and-receipts', title: 'Invoices and receipts', keywords: 'invoice receipt vat billing details tax' },
      { id: 'cancelling-and-renewing', title: 'Cancelling and renewing', keywords: 'cancel renew expire paused payment method failed' },
    ],
  },
];

export const guideNav = guides.map(({ slug, title }) => ({ slug, title }));
export const getGuide = (slug: string) => guides.find((g) => g.slug === slug);

export interface HelpResult {
  href: string;
  title: string;
  context: string;
}

export function searchHelp(query: string): HelpResult[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const results: Array<HelpResult & { score: number }> = [];
  for (const g of guides) {
    for (const h of g.headings) {
      const heading = h.title.toLowerCase();
      const hay = `${heading} ${h.keywords} ${g.title.toLowerCase()}`;
      if (!terms.every((t) => hay.includes(t))) continue;
      const score = terms.reduce((s, t) => s + (heading.includes(t) ? 3 : h.keywords.includes(t) ? 2 : 0), 0);
      if (score) results.push({ href: `/help/${g.slug}#${h.id}`, title: h.title, context: g.title, score });
    }
  }
  return results
    .sort((a, b) => b.score - a.score)
    .map(({ href, title, context }) => ({ href, title, context }));
}

export const headingId = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
