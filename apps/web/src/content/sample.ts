import type { LanguageCode, SentimentValue } from '../lib/sources';

export interface SampleMention {
  id: string;
  source: string;
  title: string;
  excerpt: string;
  summary: string;
  author: string;
  sentiment: SentimentValue;
  topic: string;
  language: LanguageCode;
  entities: string[];
  relevant: boolean;
  published_at: string;
  created_at: string;
  discovery_method: 'official' | 'rss' | 'smart_search';
  tags: string[];
}

export const sampleBrand = 'Sahel Harvest';

const m = (x: Omit<SampleMention, 'created_at' | 'relevant' | 'tags' | 'discovery_method'> & Partial<SampleMention>): SampleMention => ({
  created_at: x.published_at,
  relevant: true,
  tags: [],
  discovery_method: 'official',
  ...x,
});

export const sampleMentions: SampleMention[] = [
  m({
    id: '1',
    source: 'newsapi',
    title: 'Sahel Harvest opens a grain store in Kano',
    excerpt: 'The new store on Zaria Road will buy millet and sorghum directly from nearby farming cooperatives.',
    summary: 'A local paper reports that Sahel Harvest opened a grain store in Kano to buy from cooperatives.',
    author: 'City Business Desk',
    sentiment: 'positive',
    topic: 'Expansion',
    language: 'en',
    entities: ['Sahel Harvest', 'Kano'],
    published_at: '2026-12-18T09:00:00Z',
    tags: ['kano'],
  }),
  m({
    id: '2',
    source: 'facebook',
    title: 'Orders arriving late in Ibadan',
    excerpt: 'Sahel Harvest delivery late again o. I pay ₦18,500 and nobody tell me why e never land.',
    summary: 'A customer complains that a paid Sahel Harvest order arrived late and that updates were missing.',
    author: 'Oyo Shoppers Forum',
    sentiment: 'negative',
    topic: 'Delivery',
    language: 'pcm',
    entities: ['Sahel Harvest', 'Ibadan'],
    published_at: '2026-12-17T15:20:00Z',
    discovery_method: 'smart_search',
  }),
  m({
    id: '3',
    source: 'youtube',
    title: 'How the new price list works',
    excerpt: 'A short explainer walks through the revised wholesale prices for small retailers.',
    summary: 'A video explains Sahel Harvest’s revised wholesale price list without taking a side.',
    author: 'Market Notes',
    sentiment: 'neutral',
    topic: 'Pricing',
    language: 'en',
    entities: ['Sahel Harvest'],
    published_at: '2026-12-16T11:00:00Z',
  }),
  m({
    id: '4',
    source: 'x',
    title: 'Kamfanin Sahel Harvest ya buɗe sabon shago',
    excerpt: 'Abin farin ciki ne: Sahel Harvest ta ƙara ɗaukar matasa aiki a Kano.',
    summary: 'A post welcomes Sahel Harvest’s new outlet and the jobs it is creating in Kano.',
    author: 'Kano Daily Voices',
    sentiment: 'positive',
    topic: 'Jobs',
    language: 'ha',
    entities: ['Sahel Harvest', 'Kano'],
    published_at: '2026-12-15T08:45:00Z',
  }),
  m({
    id: '5',
    source: 'google_news',
    title: 'Retailers weigh quality against cost',
    excerpt: 'Shop owners praised the packaging but said tighter margins left some of them uneasy.',
    summary: 'Retailers praise Sahel Harvest’s quality while raising concerns about wholesale costs.',
    author: 'Trade Weekly',
    sentiment: 'mixed',
    topic: 'Pricing',
    language: 'en',
    entities: ['Sahel Harvest'],
    published_at: '2026-12-14T13:10:00Z',
  }),
  m({
    id: '6',
    source: 'instagram',
    title: 'Ọjà tó dára ní ìlú Ìbàdàn',
    excerpt: 'Ẹ kú iṣẹ́ o, Sahel Harvest! Ọjà yín dára, owo rẹ̀ sì wà ní ₦4,500.',
    summary: 'A shopper praises Sahel Harvest’s produce and mentions the price.',
    author: 'Iya Basira Kitchen',
    sentiment: 'positive',
    topic: 'Quality',
    language: 'yo',
    entities: ['Sahel Harvest'],
    published_at: '2026-12-13T17:30:00Z',
  }),
  m({
    id: '7',
    source: 'rss',
    title: 'State farm programme lists partners',
    excerpt: 'Sahel Harvest is named among the firms joining the dry-season farming programme.',
    summary: 'A news bulletin lists Sahel Harvest as one of the partners in a farming programme.',
    author: 'Agric Wire',
    sentiment: 'neutral',
    topic: 'Partnerships',
    language: 'en',
    entities: ['Sahel Harvest'],
    published_at: '2026-12-12T07:00:00Z',
    discovery_method: 'rss',
  }),
  m({
    id: '8',
    source: 'tiktok',
    title: 'Ahịa Onitsha: ọnụ ahịa rịrị elu',
    excerpt: 'Ndị ahịa Sahel Harvest na-ekwu na ọnụ ahịa rịgoro, a chọrọ m ka ha kọwaa ya.',
    summary: 'A video says buyers find Sahel Harvest prices higher and want an explanation.',
    author: 'Onitsha Street Talk',
    sentiment: 'negative',
    topic: 'Pricing',
    language: 'ig',
    entities: ['Sahel Harvest', 'Onitsha'],
    published_at: '2026-12-11T19:00:00Z',
    discovery_method: 'smart_search',
  }),
  m({
    id: '9',
    source: 'x',
    title: 'Mixed first impressions from Kaduna',
    excerpt: 'Staff were helpful on day one, but the queue for pickup stretched down the road.',
    summary: 'A visitor liked the staff at Sahel Harvest but found the pickup queue long.',
    author: 'Northside Review',
    sentiment: 'mixed',
    topic: 'Service',
    language: 'en',
    entities: ['Sahel Harvest', 'Kaduna'],
    published_at: '2026-12-10T10:15:00Z',
  }),
];

export const languageSamples: Array<{ code: LanguageCode; native: string; line: string; meaning: string; sentiment: SentimentValue; topic: string }> = [
  {
    code: 'en',
    native: 'English',
    line: 'The new office in Abuja cut delivery to ₦1,200 and staff answered every call.',
    meaning: 'A customer praises lower delivery fees and responsive staff.',
    sentiment: 'positive',
    topic: 'Service',
  },
  {
    code: 'ha',
    native: 'Hausa',
    line: 'Ƙarin farashi ya ɓata wa ’yan kasuwa rai. A yanzu ana sayar da buhu ₦45,000.',
    meaning: 'Traders are unhappy about the price rise; a sack now sells for ₦45,000.',
    sentiment: 'negative',
    topic: 'Pricing',
  },
  {
    code: 'pcm',
    native: 'Nigerian Pidgin',
    line: 'The food sweet well well, but delivery take time. I don pay ₦6,000 since morning.',
    meaning: 'The food was very good, but delivery was slow after an early payment.',
    sentiment: 'mixed',
    topic: 'Delivery',
  },
  {
    code: 'yo',
    native: 'Yorùbá',
    line: 'Ilé iṣẹ́ yìí ń ṣe iṣẹ́ tó dára. Mo ra ẹrù kan ní ₦12,000, inú mi sì dùn.',
    meaning: 'This business does good work. I bought a load for ₦12,000 and I am happy.',
    sentiment: 'positive',
    topic: 'Quality',
  },
  {
    code: 'ig',
    native: 'Igbo',
    line: 'Ụlọ ahịa ahụ ga-emeghe na Enugwu n’abalị iri nke ọnwa a. Ọnụ ego bụ ₦2,500.',
    meaning: 'The shop will open in Enugu on the tenth of this month. The price is ₦2,500.',
    sentiment: 'neutral',
    topic: 'Expansion',
  },
];

export const sampleTrend = [9, 12, 10, 14, 13, 18, 16, 15, 21, 19, 24, 22, 27, 31].map((value, i) => ({
  key: `d${i}`,
  label: `${5 + i} Dec`,
  value,
}));

export const sampleBrands = [
  { id: 'self', name: 'Sahel Harvest', own: true, mentions: 128, previous: 104, positive: 58, negative: 22, neutral: 36, mixed: 12, topic: 'Expansion' },
  { id: 'c1', name: 'Riverbank Foods', own: false, mentions: 96, previous: 101, positive: 31, negative: 26, neutral: 30, mixed: 9, topic: 'Pricing' },
  { id: 'c2', name: 'Green Millet Co.', own: false, mentions: 64, previous: 48, positive: 34, negative: 8, neutral: 17, mixed: 5, topic: 'Quality' },
];

export const netSentiment = (b: { positive: number; negative: number; neutral: number; mixed: number }) => {
  const total = b.positive + b.negative + b.neutral + b.mixed;
  return total ? Math.round(((b.positive - b.negative) / total) * 100) : 0;
};
