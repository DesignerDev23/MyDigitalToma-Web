import type { MentionCardData } from '../src';

export const sampleMentions: MentionCardData[] = [
  {
    id: 's1',
    title: 'New branch opening covered across morning papers',
    excerpt: 'The Kano branch opened on Monday, with staff describing a busy first day for walk-in customers.',
    source: 'newsapi',
    author: 'Metro Desk',
    sentiment: 'positive',
    topic: 'Expansion',
    published_at: '2026-12-18T09:00:00Z',
    created_at: '2026-12-18T10:00:00Z',
    canonical_url: 'https://example.com/branch',
    bookmarked_at: '2026-12-18T11:00:00Z',
    tags: ['kano'],
  },
  {
    id: 's2',
    title: 'Customers ask about delivery delays',
    excerpt: 'Several posts describe orders arriving later than promised during the holiday week.',
    source: 'facebook',
    author: 'Consumer watch',
    sentiment: 'negative',
    topic: 'Delivery',
    discovery_method: 'smart_search',
    created_at: '2026-12-17T12:00:00Z',
    canonical_url: 'https://example.com/delivery',
  },
  {
    id: 's3',
    title: 'Price announcement explained',
    excerpt: 'A short video walks through the revised price list for small business customers.',
    source: 'youtube',
    author: 'Business Brief',
    sentiment: 'neutral',
    topic: 'Pricing',
    created_at: '2026-12-16T12:00:00Z',
    canonical_url: 'https://example.com/pricing',
  },
];

export const sampleTrend = Array.from({ length: 30 }, (_, i) => ({
  key: `d${i}`,
  label: `${i + 1} Dec`,
  value: Math.round(12 + 8 * Math.sin(i / 3) + (i > 18 ? 10 : 0) + (i % 4)),
}));
