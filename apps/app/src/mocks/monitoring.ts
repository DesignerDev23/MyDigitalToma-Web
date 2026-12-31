import type { Alert, AlertEvent, Briefing, CollectionRunDetail, Competitor, CompetitorMention, ExportJob, FacebookPage, Keyword, MentionDetail, Organization, RssFeed, SmartSearchRun, Source } from '@mdt/api';
import { http, HttpResponse } from 'msw';

const base = '*/api/v1';
const DAY = 86_400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const now = () => new Date().toISOString();
const uid = (group: number, n: number) => `${String(group).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fresh = () => crypto.randomUUID();

const headlines = [
  'Kola Foods opens a new plant in Kano',
  'Customers praise Kola Foods’ new millet cereal',
  'Shoppers question rising prices at Kola Foods',
  'Kola Foods partners with farmers in Kaduna',
  'Review: tasting the Kola Foods breakfast range',
  'Kola Foods delivery delays frustrate buyers in Lagos',
  'Kola Foods named among the region’s growing brands',
  'Inside the Kola Foods sustainability programme',
  'Kola Foods launches a school feeding drive',
  'Analysts weigh in on Kola Foods expansion',
];
const topics = ['Expansion', 'Product quality', 'Pricing', 'Community', 'Delivery'];
const sources = ['newsapi', 'google_news', 'rss', 'x', 'facebook', 'youtube'];
const sentiments = ['positive', 'positive', 'neutral', 'negative', 'positive', 'mixed', 'neutral'] as const;
const languages = ['en', 'en', 'en', 'ha', 'pcm', 'yo', 'ig'];
const authors = ['Amina Bello', 'Chidi Okeke', 'Tunde Adeyemi', 'Daily Ledger', null];

function makeMention(i: number, daysAgo: number): MentionDetail {
  const pending = i < 3;
  const source = sources[i % sources.length]!;
  const title = headlines[i % headlines.length]!;
  const at = ago(daysAgo);
  return {
    id: uid(10, i),
    source,
    canonical_url: `https://example.com/stories/${i}`,
    title: i === 7 ? null : title,
    excerpt: `${title}. The story was widely shared across the region and drew comments from customers and retailers.`,
    author: authors[i % authors.length] ?? null,
    published_at: at,
    language: languages[i % languages.length]!,
    country_code: 'NG',
    discovery_method: source === 'rss' ? 'rss' : i % 9 === 4 ? 'smart_search' : 'official',
    coverage: i % 11 === 5 ? 'partial' : 'full',
    analysis_status: pending ? 'pending' : 'analyzed',
    relevant: pending ? null : i % 13 !== 6,
    sentiment: pending ? null : sentiments[i % sentiments.length]!,
    topic: pending ? null : topics[i % topics.length]!,
    entities: pending ? [] : ['Kola Foods', ['Kano', 'Lagos', 'Kaduna'][i % 3]!],
    summary: pending ? null : `Coverage of Kola Foods focused on ${topics[i % topics.length]!.toLowerCase()}.`,
    analyzed_at: pending ? null : at,
    analysis_error: null,
    bookmarked_at: i % 8 === 3 ? at : null,
    tags: i % 6 === 2 ? ['launch'] : [],
    corrected_fields: [],
    created_at: at,
    corrections: [],
  };
}

const plan = (code: string, name: string, price: number, scale: number) => ({
  id: uid(90, scale),
  code,
  name,
  description: null,
  monthly_price_kobo: price,
  currency: 'NGN',
  monthly_mentions: 500 * scale,
  search_words: 5 * scale,
  seats: 2 * scale,
  allowed_sources: scale > 1 ? ['newsapi', 'google_news', 'rss', 'x', 'facebook', 'youtube'] : ['newsapi', 'rss'],
  check_frequency_minutes: scale > 1 ? 60 : 180,
  smart_searches_per_month: scale > 1 ? 10 * scale : 0,
  ai_briefings_per_month: scale > 1 ? 5 * scale : 0,
  exports_per_month: 5 * scale,
  history_retention_days: 90,
  competitors: scale > 1 ? 3 : 0,
});
export const mockPlans = [plan('starter', 'Starter', 1_500_000, 1), plan('growth', 'Growth', 4_500_000, 2), plan('enterprise', 'Enterprise', 12_000_000, 4)];

export function createMonitoring(orgId: string, name: string, empty = false) {
  const org: Organization = { id: orgId, name, slug: orgId, status: 'active', country_code: 'NG', default_language: 'en', brand_name: empty ? null : name, website: null, industry: empty ? null : 'Food and drink', timezone: 'Africa/Lagos', languages: ['en'], onboarding_completed_at: empty ? null : ago(20), auto_monthly_reports: true };
  const keyword = (n: number, phrase: string, kind: Keyword['kind'] = 'include'): Keyword => ({ id: uid(20, n), phrase, kind, exact_phrase: true, language: null, country_code: null, created_at: ago(20), updated_at: null });
  const run = (n: number, days: number, status: CollectionRunDetail['status'], saved: number): CollectionRunDetail => ({
    id: uid(30, n),
    trigger: n % 2 ? 'manual' : 'schedule',
    status,
    started_at: ago(days),
    finished_at: new Date(Date.parse(ago(days)) + 42_000).toISOString(),
    mentions_saved: saved,
    error_message: status === 'failed' ? 'Upstream provider timed out' : null,
    created_at: ago(days),
    logs: [
      { id: uid(31, n * 10), connector_code: 'newsapi', level: 'info', message: `newsapi returned ${saved} new mentions`, created_at: ago(days) },
      { id: uid(31, n * 10 + 1), connector_code: 'rss', level: status === 'failed' ? 'error' : 'info', message: status === 'failed' ? 'Feed could not be reached' : 'Checked 4 feeds', created_at: ago(days) },
    ],
  });
  const mentions = empty ? [] : Array.from({ length: 46 }, (_, i) => makeMention(i, i * 0.62 + (i % 4) * 0.1));
  const competitor: Competitor = { id: uid(40, 1), name: 'Sahel Harvest', phrases: ['Sahel Harvest'], website: 'https://example.org/', enabled: true, last_collected_at: ago(0.5), created_at: ago(10), updated_at: null };
  const competitorMentions: CompetitorMention[] = Array.from({ length: 18 }, (_, i) => ({
    id: uid(41, i),
    source: sources[i % 4]!,
    url: `https://example.org/news/${i}`,
    title: `Sahel Harvest update ${i + 1}`,
    excerpt: 'Sahel Harvest shared news about its latest products.',
    author: authors[i % authors.length] ?? null,
    published_at: ago(i * 1.3),
    analysis_status: 'analyzed',
    relevant: true,
    sentiment: sentiments[(i + 2) % sentiments.length]!,
    topic: topics[(i + 1) % topics.length]!,
    summary: null,
    created_at: ago(i * 1.3),
  }));
  const alert: Alert = { id: uid(50, 1), name: 'Negative spike', kind: 'negative_spike', phrase: null, threshold: 5, email_enabled: true, in_app_enabled: true, enabled: true, created_at: ago(15), updated_at: null };
  return {
    org,
    keywords: empty ? [] : [keyword(1, 'Kola Foods'), keyword(2, 'Kola cereal'), keyword(3, 'kola nut', 'exclude')],
    sources: ['newsapi', 'google_news', 'rss', 'youtube', 'x', 'instagram', 'facebook'].map(
      (code, i): Source => ({ id: uid(60, i), connector_code: code, enabled: i < 3, status: i === 4 ? 'limited' : i === 5 ? 'not_set_up' : 'connected', status_message: i === 4 ? 'Rate limit reached' : null, last_checked_at: i === 3 ? null : ago(0.2) }),
    ),
    feeds: [{ id: uid(61, 1), organization_id: null, url: 'https://example.com/feed', title: 'National business news', enabled: true, last_fetched_at: ago(0.1), last_error: null, created_at: ago(30) }] as RssFeed[],
    pages: [] as FacebookPage[],
    runs: empty ? [] : [run(1, 0.1, 'completed', 6), run(2, 0.6, 'completed', 3), run(3, 1.2, 'failed', 0), run(4, 2, 'completed', 9)],
    collection: {
      enabled: true,
      scheduleMode: 'plan' as 'plan' | 'interval' | 'daily',
      intervalMinutes: null as number | null,
      dailyTime: null as string | null,
    },
    mentions,
    competitors: empty ? [] : [competitor],
    competitorMentions: new Map<string, CompetitorMention[]>([[competitor.id, competitorMentions]]),
    briefings: (empty ? [] : [{ id: uid(70, 1), title: 'Weekly coverage for Kola Foods', body: 'Coverage of Kola Foods was mostly positive this week, led by the opening of the Kano plant.\n\nPricing drew the most criticism, mainly on social platforms.\n\nDelivery delays in Lagos were mentioned several times and may need a response.', period_start: ago(8), period_end: ago(1), model: 'mock', created_at: ago(1) }]) as Briefing[],
    searches: (empty ? [] : [{ id: uid(71, 1), query: 'Kola Foods', sites: ['facebook', 'instagram'], status: 'completed', provider: 'mock', mentions_saved: 4, error_message: null, created_at: ago(2), finished_at: ago(2) }]) as SmartSearchRun[],
    alerts: empty ? [] : [alert],
    events: (empty ? [] : [{ id: uid(51, 1), alert_id: alert.id, mention_id: mentions[3]!.id, title: 'Negative mentions are rising', body: 'Seven negative mentions in the last 24 hours.', created_at: ago(0.1) }]) as AlertEvent[],
    exports: [] as ExportJob[],
    used: { monthly_mentions: empty ? 0 : 800, smart_searches: empty ? 0 : 6, ai_briefings: empty ? 0 : 2, exports: empty ? 0 : 1 },
  };
}
export type Monitoring = ReturnType<typeof createMonitoring>;

function count<T>(items: T[], key: (t: T) => string | null) {
  const map = new Map<string, number>();
  for (const item of items) {
    const k = key(item);
    if (k !== null) map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map].sort((a, b) => b[1] - a[1]);
}
const when = (m: { published_at: string | null; created_at: string }) => m.published_at ?? m.created_at;
const strip = (m: MentionDetail) => ({ ...m, corrections: undefined });
const trend = (list: MentionDetail[]) =>
  count(
    list.filter((m) => Date.parse(when(m)) > Date.now() - 30 * DAY),
    (m) => when(m).slice(0, 10),
  )
    .map(([day, n]) => ({ day, count: n }))
    .sort((a, b) => a.day.localeCompare(b.day));

// Mock request bodies mirror the API inputs.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = Record<string, any>;
interface Ctx {
  db: Monitoring;
  id: string;
  body: Body;
  query: URLSearchParams;
}
const fail = (status: number, code: string, message: string) => HttpResponse.json({ error: { code, message } }, { status });
const missing = () => fail(404, 'NOT_FOUND', 'Not found');

function collectionSettings(db: Monitoring) {
  const plan = 60;
  const interval = db.collection.scheduleMode === 'interval' ? Math.max(db.collection.intervalMinutes ?? plan, plan) : db.collection.scheduleMode === 'plan' ? plan : null;
  const last = db.runs[0]?.created_at ?? null;
  return {
    enabled: db.collection.enabled,
    scheduleMode: db.collection.scheduleMode,
    intervalMinutes: db.collection.intervalMinutes,
    dailyTime: db.collection.scheduleMode === 'daily' ? (db.collection.dailyTime ?? '09:00') : db.collection.dailyTime,
    timezone: db.org.timezone,
    planFrequencyMinutes: plan,
    effectiveIntervalMinutes: interval,
    platformEnabled: true,
    lastRunAt: last,
    nextRunAt: db.collection.enabled ? new Date(Date.now() + (interval ?? 60) * 60_000).toISOString() : null,
  };
}

export function monitoringHandlers(resolve: (request: Request) => Monitoring | Response, userId: string, delay = 0) {
  const wait = () => (delay ? new Promise((r) => setTimeout(r, delay)) : undefined);
  const on = (method: 'get' | 'post' | 'patch' | 'put' | 'delete', path: string, handler: (ctx: Ctx) => unknown | Promise<unknown>) =>
    http[method](`${base}${path}`, async ({ request, params }) => {
      const db = resolve(request);
      if (db instanceof Response) return db;
      const body = method === 'get' || method === 'delete' ? {} : (((await request.json().catch(() => ({}))) ?? {}) as Body);
      const result = await handler({ db, id: String(params.id ?? ''), body, query: new URL(request.url).searchParams });
      if (result instanceof Response) return result;
      return HttpResponse.json(result as never, { status: method === 'post' ? 201 : 200 });
    });
  const find = <T extends { id: string }>(list: T[], id: string) => list.find((x) => x.id === id);
  const drop = <T extends { id: string }>(list: T[], id: string) => {
    const i = list.findIndex((x) => x.id === id);
    if (i < 0) return missing();
    list.splice(i, 1);
    return { message: 'Deleted' };
  };
  const analysis = (db: Monitoring) => ({
    configured: true,
    analysisModel: 'mock',
    briefingModel: 'mock',
    pending: db.mentions.filter((m) => m.analysis_status === 'pending').length,
    analyzed: db.mentions.filter((m) => m.analysis_status === 'analyzed').length,
    unanalysed: db.mentions.filter((m) => m.analysis_status === 'unanalysed').length,
  });
  const advance = (db: Monitoring, r: CollectionRunDetail) => {
    if (r.status !== 'pending' && r.status !== 'running') return r;
    const age = Date.now() - Date.parse(r.created_at);
    if (age > (delay ? 5000 : 0)) {
      r.status = 'completed';
      r.started_at ??= r.created_at;
      r.finished_at = now();
      r.mentions_saved = 2;
      const added = [makeMention(db.mentions.length + 100, 0), makeMention(db.mentions.length + 101, 0)].map((m) => ({ ...m, id: fresh() }));
      db.mentions.unshift(...added);
      db.used.monthly_mentions += 2;
      r.logs.push({ id: fresh(), connector_code: 'newsapi', level: 'info', message: 'newsapi returned 2 new mentions', created_at: now() });
    } else if (age > 1500) {
      r.status = 'running';
      r.started_at ??= now();
    }
    return r;
  };
  const summary = (r: CollectionRunDetail) => ({ ...r, logs: undefined });
  const brand = (id: string, name: string, own: boolean, list: Array<{ source: string; sentiment: string | null; topic: string | null }>, total: number) => {
    const s = (k: string) => list.filter((m) => m.sentiment === k).length;
    const sentiment = { positive: s('positive'), negative: s('negative'), neutral: s('neutral'), mixed: s('mixed') };
    const rated = Object.values(sentiment).reduce((a, b) => a + b, 0);
    return {
      id,
      name,
      own,
      mentions: list.length,
      shareOfVoice: total ? Math.round((list.length / total) * 1000) / 10 : 0,
      previousMentions: Math.max(0, list.length - 3),
      changePercent: list.length > 3 ? Math.round((3 / (list.length - 3)) * 100) : null,
      sentiment,
      netSentiment: rated ? Math.round(((sentiment.positive - sentiment.negative) / rated) * 100) : null,
      sources: count(list, (m) => m.source).map(([source, mentions]) => ({ source, mentions })),
      topTopics: count(list, (m) => m.topic).slice(0, 5).map(([topic, mentions]) => ({ topic, mentions })),
    };
  };

  return [
    http.get(`${base}/plans`, () => HttpResponse.json(mockPlans)),
    on('get', '/organizations/current', ({ db }) => db.org),
    on('patch', '/organizations/current', ({ db, body }) => {
      if (body.name) db.org.name = body.name;
      if (body.brandName) db.org.brand_name = body.brandName;
      if (body.website) db.org.website = body.website;
      if (body.industry) db.org.industry = body.industry;
      if (body.timezone) db.org.timezone = body.timezone;
      return db.org;
    }),
    on('post', '/onboarding/complete', ({ db }) => {
      db.org.onboarding_completed_at = now();
      return { message: 'Onboarding complete' };
    }),

    on('get', '/keywords', ({ db }) => db.keywords),
    on('post', '/keywords', ({ db, body }) => {
      const kind = body.kind ?? 'include';
      if (kind === 'include' && db.keywords.filter((k) => k.kind === 'include').length >= 10) return fail(402, 'QUOTA_EXCEEDED', 'Search word limit reached');
      const k: Keyword = { id: fresh(), phrase: body.phrase, kind, exact_phrase: body.exactPhrase ?? true, language: body.language ?? null, country_code: body.countryCode ?? null, created_at: now(), updated_at: null };
      db.keywords.push(k);
      return k;
    }),
    on('patch', '/keywords/:id', ({ db, id, body }) => {
      const k = find(db.keywords, id);
      if (!k) return missing();
      if (body.phrase) k.phrase = body.phrase;
      if (body.exactPhrase !== undefined) k.exact_phrase = body.exactPhrase;
      if (body.language) k.language = body.language;
      if (body.countryCode) k.country_code = body.countryCode;
      return k;
    }),
    on('delete', '/keywords/:id', ({ db, id }) => drop(db.keywords, id)),

    on('get', '/sources', ({ db }) => db.sources),
    on('patch', '/sources/:id', ({ db, id, body }) => {
      const s = find(db.sources, id);
      return s ? Object.assign(s, { enabled: body.enabled }) : missing();
    }),
    on('post', '/sources/:id/health-check', async ({ db, id }) => {
      await wait();
      const s = find(db.sources, id);
      if (!s) return missing();
      Object.assign(s, { status: 'connected', status_message: null, last_checked_at: now() });
      return { id, connectorCode: s.connector_code, status: s.status, message: null };
    }),
    on('get', '/rss-feeds', ({ db }) => db.feeds),
    on('post', '/rss-feeds', ({ db, body }) => {
      const f: RssFeed = { id: fresh(), organization_id: db.org.id, url: body.url, title: body.title ?? null, enabled: true, last_fetched_at: null, last_error: null, created_at: now() };
      db.feeds.push(f);
      return f;
    }),
    on('delete', '/rss-feeds/:id', ({ db, id }) => drop(db.feeds, id)),
    on('get', '/facebook-pages', ({ db }) => db.pages),
    on('post', '/facebook-pages', ({ db, body }) => {
      const p: FacebookPage = { id: fresh(), page_url: body.pageUrl, page_name: body.pageName ?? null, enabled: true, created_at: now(), updated_at: null };
      db.pages.push(p);
      return p;
    }),
    on('patch', '/facebook-pages/:id', ({ db, id, body }) => {
      const p = find(db.pages, id);
      return p ? Object.assign(p, { enabled: body.enabled }) : missing();
    }),
    on('delete', '/facebook-pages/:id', ({ db, id }) => drop(db.pages, id)),

    on('get', '/collection/settings', ({ db }) => collectionSettings(db)),
    on('patch', '/collection/settings', ({ db, body }) => {
      if (body.enabled !== undefined) db.collection.enabled = !!body.enabled;
      if (body.scheduleMode) db.collection.scheduleMode = body.scheduleMode;
      if (body.intervalMinutes !== undefined) db.collection.intervalMinutes = Number(body.intervalMinutes);
      if (body.dailyTime) db.collection.dailyTime = String(body.dailyTime);
      if (db.collection.scheduleMode === 'interval') {
        const plan = 60;
        const interval = db.collection.intervalMinutes ?? plan;
        if (interval < plan) return fail(400, 'VALIDATION_ERROR', `Searches cannot run more often than every ${plan} minutes on this plan`);
        db.collection.intervalMinutes = interval;
      }
      if (db.collection.scheduleMode === 'daily' && !db.collection.dailyTime) db.collection.dailyTime = '09:00';
      return collectionSettings(db);
    }),
    on('get', '/collection/runs', ({ db }) => db.runs.map((r) => summary(advance(db, r)))),
    on('post', '/collection/runs', ({ db }) => {
      const r: CollectionRunDetail = { id: fresh(), trigger: 'manual', status: 'pending', started_at: null, finished_at: null, mentions_saved: 0, error_message: null, created_at: now(), logs: [] };
      db.runs.unshift(r);
      return { id: r.id, status: r.status };
    }),
    on('get', '/collection/runs/:id', ({ db, id }) => {
      const r = find(db.runs, id);
      return r ? advance(db, r) : missing();
    }),
    on('get', '/collection/runs/:id/events', ({ db, id }) => {
      const r = find(db.runs, id);
      if (!r) return missing();
      return new HttpResponse(`data: ${JSON.stringify(summary(r))}\n\n`, { headers: { 'content-type': 'text/event-stream' } });
    }),

    on('get', '/mentions', ({ db, query: q }) => {
      const text = q.get('q')?.toLowerCase();
      const list = db.mentions.filter((m) => {
        const at = Date.parse(when(m));
        if (q.get('from') && at < Date.parse(q.get('from')!)) return false;
        if (q.get('to') && at > Date.parse(q.get('to')!)) return false;
        if (q.get('sentiment') && m.sentiment !== q.get('sentiment')) return false;
        if (q.get('source') && m.source !== q.get('source')) return false;
        if (q.get('topic') && m.topic?.toLowerCase() !== q.get('topic')!.toLowerCase()) return false;
        if (q.get('discoveryMethod') && m.discovery_method !== q.get('discoveryMethod')) return false;
        if (q.get('analysisStatus') && m.analysis_status !== q.get('analysisStatus')) return false;
        if (q.get('bookmarked') && !!m.bookmarked_at !== (q.get('bookmarked') === 'true')) return false;
        if (q.get('tag') && !m.tags.includes(q.get('tag')!)) return false;
        if (text && !`${m.title ?? ''} ${m.excerpt ?? ''}`.toLowerCase().includes(text)) return false;
        return true;
      });
      const start = Number(q.get('cursor') ?? 0);
      const limit = Number(q.get('limit') ?? 20);
      return { items: list.slice(start, start + limit).map(strip), nextCursor: start + limit < list.length ? String(start + limit) : null };
    }),
    on('get', '/mentions/:id', ({ db, id }) => find(db.mentions, id) ?? missing()),
    on('post', '/mentions/:id/bookmark', ({ db, id }) => {
      const m = find(db.mentions, id);
      if (!m) return missing();
      m.bookmarked_at = now();
      return { id, bookmarked_at: m.bookmarked_at };
    }),
    on('delete', '/mentions/:id/bookmark', ({ db, id }) => {
      const m = find(db.mentions, id);
      if (!m) return missing();
      m.bookmarked_at = null;
      return { id, bookmarked_at: null };
    }),
    on('put', '/mentions/:id/tags', ({ db, id, body }) => {
      const m = find(db.mentions, id);
      if (!m) return missing();
      m.tags = [...new Set((body.tags as string[]).map((t) => t.toLowerCase()))];
      return { id, tags: m.tags };
    }),
    on('post', '/mentions/:id/corrections', ({ db, id, body }) => {
      const m = find(db.mentions, id);
      if (!m) return missing();
      const record = m as unknown as Record<string, unknown>;
      for (const [field, value] of Object.entries(body)) {
        m.corrections.unshift({ id: fresh(), field, previous_value: record[field] == null ? null : String(record[field]), new_value: String(value), user_id: userId, created_at: now() });
        record[field] = value;
        if (!m.corrected_fields.includes(field)) m.corrected_fields.push(field);
      }
      return strip(m);
    }),
    on('get', '/analysis/status', ({ db }) => analysis(db)),
    on('post', '/analysis/run', async ({ db }) => {
      await wait();
      const batch = db.mentions.filter((m) => m.analysis_status === 'pending').slice(0, 10);
      for (const m of batch) Object.assign(m, { analysis_status: 'analyzed', relevant: true, sentiment: 'positive', topic: 'Expansion', summary: 'Coverage of Kola Foods.', analyzed_at: now() });
      return { ...analysis(db), processed: batch.length };
    }),

    on('get', '/dashboard', ({ db }) => {
      const list = db.mentions;
      const last = db.runs[0] && advance(db, db.runs[0]);
      return {
        totals: { mentions: list.length, analyzed: list.filter((m) => m.analysis_status === 'analyzed').length, pending: list.filter((m) => m.analysis_status === 'pending').length, bookmarked: list.filter((m) => m.bookmarked_at).length, relevant: list.filter((m) => m.relevant).length },
        sentiment: count(list, (m) => m.sentiment ?? 'unanalysed').map(([sentiment, n]) => ({ sentiment, count: n })),
        topics: count(list, (m) => m.topic).map(([topic, n]) => ({ topic, count: n })),
        trend: trend(list),
        topSources: count(list, (m) => m.source).map(([source, n]) => ({ source, count: n })),
        recent: list.slice(0, 8).map(({ id, source, canonical_url, title, excerpt, sentiment, topic, published_at, created_at }) => ({ id, source, canonical_url, title, excerpt, sentiment, topic, published_at, created_at })),
        lastRun: last ? summary(last) : null,
      };
    }),
    on('get', '/insights', ({ db }) => {
      const list = db.mentions;
      return {
        totals: { mentions: list.length, analyzed: list.filter((m) => m.analysis_status === 'analyzed').length, relevant: list.filter((m) => m.relevant).length },
        sentiment: count(list, (m) => m.sentiment).map(([sentiment, n]) => ({ sentiment, count: n })),
        topics: count(list, (m) => m.topic).map(([topic, n]) => ({ topic, count: n })),
        languages: count(list, (m) => m.language ?? 'unknown').map(([language, n]) => ({ language, count: n })),
        sources: count(list, (m) => m.source).map(([source, n]) => ({ source, count: n })),
        authors: count(list, (m) => m.author ?? 'Unknown').map(([author, n]) => ({ author, count: n })),
        discovery: count(list, (m) => m.discovery_method).map(([discovery_method, n]) => ({ discovery_method, count: n })),
        trend: trend(list),
      };
    }),

    on('get', '/competitors', ({ db }) => ({ limit: 3, used: db.competitors.filter((c) => c.enabled).length, competitors: db.competitors.map((c) => ({ ...c, mentions: db.competitorMentions.get(c.id)?.length ?? 0 })) })),
    on('post', '/competitors', ({ db, body }) => {
      const c: Competitor = { id: fresh(), name: body.name, phrases: body.phrases ?? [body.name], website: body.website ?? null, enabled: true, last_collected_at: null, created_at: now(), updated_at: null };
      db.competitors.push(c);
      return c;
    }),
    on('get', '/competitors/comparison', ({ db, query }) => {
      const days = Number(query.get('days') ?? 30);
      const source = query.get('source');
      const within = <T extends { source: string; published_at: string | null; created_at: string }>(list: T[]) => list.filter((m) => Date.parse(when(m)) > Date.now() - days * DAY && (!source || m.source === source));
      const groups = [{ id: 'self', name: db.org.brand_name ?? db.org.name, own: true, list: within(db.mentions) as Array<MentionDetail | CompetitorMention> }, ...db.competitors.filter((c) => c.enabled).map((c) => ({ id: c.id, name: c.name, own: false, list: within(db.competitorMentions.get(c.id) ?? []) as Array<MentionDetail | CompetitorMention> }))];
      const total = groups.reduce((a, g) => a + g.list.length, 0);
      const rows = new Map<string, Record<string, string | number>>();
      for (const g of groups)
        for (const m of g.list) {
          const day = when(m).slice(0, 10);
          const row = rows.get(day) ?? { day };
          row[g.id] = Number(row[g.id] ?? 0) + 1;
          rows.set(day, row);
        }
      return { days, source, totalMentions: total, brands: groups.map((g) => brand(g.id, g.name, g.own, g.list, total)), trend: [...rows.values()].sort((a, b) => String(a.day).localeCompare(String(b.day))) };
    }),
    on('patch', '/competitors/:id', ({ db, id, body }) => {
      const c = find(db.competitors, id);
      return c ? Object.assign(c, body, { updated_at: now() }) : missing();
    }),
    on('delete', '/competitors/:id', ({ db, id }) => drop(db.competitors, id)),
    on('post', '/competitors/:id/collect', ({ db, id }) => {
      const c = find(db.competitors, id);
      if (!c) return missing();
      c.last_collected_at = now();
      return { status: 'queued', message: 'Collection queued' };
    }),
    on('get', '/competitors/:id/mentions', ({ db, id, query }) => {
      const list = (db.competitorMentions.get(id) ?? []).filter((m) => (!query.get('sentiment') || m.sentiment === query.get('sentiment')) && (!query.get('source') || m.source === query.get('source')));
      const offset = Number(query.get('offset') ?? 0);
      return list.slice(offset, offset + Number(query.get('limit') ?? 50));
    }),

    on('get', '/briefings', ({ db }) => db.briefings),
    on('get', '/briefings/:id', ({ db, id }) => find(db.briefings, id) ?? missing()),
    on('post', '/briefings', async ({ db, body }) => {
      await wait();
      const days = body.days ?? 7;
      const b: Briefing = { id: fresh(), title: `Coverage over the last ${days} days`, body: 'Kola Foods coverage held steady over this period.\n\nExpansion and product quality were the leading topics.', period_start: ago(days), period_end: now(), model: 'mock', created_at: now() };
      db.briefings.unshift(b);
      db.used.ai_briefings++;
      return b;
    }),
    on('post', '/smart-search', async ({ db, body }) => {
      await wait();
      const r: SmartSearchRun = { id: fresh(), query: body.query ?? db.keywords.filter((k) => k.kind === 'include').slice(0, 5).map((k) => k.phrase).join(', '), sites: body.sites ?? ['facebook', 'instagram', 'tiktok'], status: 'completed', provider: 'mock', mentions_saved: 2, error_message: null, created_at: now(), finished_at: now() };
      db.searches.unshift(r);
      db.mentions.unshift(...[0, 1].map((i) => ({ ...makeMention(i + 4, 0), id: fresh(), source: 'tiktok', discovery_method: 'smart_search' as const })));
      db.used.smart_searches++;
      return { id: r.id, status: r.status, provider: r.provider, mentionsSaved: r.mentions_saved, query: r.query, sites: r.sites };
    }),
    on('get', '/smart-search/runs', ({ db }) => db.searches),
    on('get', '/smart-search/runs/:id', ({ db, id }) => find(db.searches, id) ?? missing()),

    on('get', '/alerts', ({ db }) => db.alerts),
    on('get', '/alerts/events', ({ db }) => db.events),
    on('post', '/alerts/evaluate', async () => {
      await wait();
      return { fired: 0 };
    }),
    on('post', '/alerts', ({ db, body }) => {
      const a: Alert = { id: fresh(), name: body.name, kind: body.kind, phrase: body.phrase ?? null, threshold: body.threshold ?? 5, email_enabled: body.emailEnabled ?? true, in_app_enabled: body.inAppEnabled ?? true, enabled: true, created_at: now(), updated_at: null };
      db.alerts.push(a);
      return a;
    }),
    on('patch', '/alerts/:id', ({ db, id, body }) => {
      const a = find(db.alerts, id);
      if (!a) return missing();
      const map = { name: 'name', phrase: 'phrase', threshold: 'threshold', emailEnabled: 'email_enabled', inAppEnabled: 'in_app_enabled', enabled: 'enabled' } as const;
      for (const [k, v] of Object.entries(map)) if (body[k] !== undefined) (a as unknown as Record<string, unknown>)[v] = body[k];
      return a;
    }),
    on('delete', '/alerts/:id', ({ db, id }) => {
      db.events = db.events.filter((e) => e.alert_id !== id);
      return drop(db.alerts, id);
    }),

    on('get', '/exports', ({ db }) => db.exports),
    on('post', '/exports', async ({ db, body }) => {
      await wait();
      const e: ExportJob = { id: fresh(), format: body.format ?? 'csv', status: 'completed', row_count: db.mentions.length, error_message: null, created_at: now(), finished_at: now() };
      db.exports.unshift(e);
      db.used.exports++;
      return e;
    }),
    on('get', '/exports/:id', ({ db, id }) => find(db.exports, id) ?? missing()),
    on('get', '/exports/:id/file', ({ db }) => new HttpResponse(`id,title\n${db.mentions.map((m) => `${m.id},"${m.title ?? ''}"`).join('\n')}`, { headers: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename="mentions.csv"' } })),
  ];
}
