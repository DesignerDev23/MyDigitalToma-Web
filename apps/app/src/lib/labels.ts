import { analysisStatuses, discoveryMethods, languages, sentiments, type AnalysisStatus, type DiscoveryMethod, type Language, type Sentiment } from '@mdt/api';
import { formatNumber, sourceInfo, type Option, type StatusTone } from '@mdt/ui';

export const sentimentLabels: Record<Sentiment, string> = { positive: 'Positive', negative: 'Negative', neutral: 'Neutral', mixed: 'Mixed' };
export const languageLabels: Record<Language, string> = { en: 'English', ha: 'Hausa', pcm: 'Nigerian Pidgin', yo: 'Yoruba', ig: 'Igbo', other: 'Other' };
export const discoveryLabels: Record<DiscoveryMethod, string> = {
  official: 'Collection',
  rss: 'RSS feed',
  smart_search: 'Smart search',
  apify: 'Social search',
};
export const analysisLabels: Record<AnalysisStatus, string> = { pending: 'Waiting for analysis', analyzed: 'Analysed', unanalysed: 'Not analysed', skipped: 'Skipped' };

export const sourceCodes = ['newsapi', 'google_news', 'rss', 'youtube', 'x', 'instagram', 'facebook', 'tiktok'] as const;

const options = <T extends string>(values: readonly T[], label: (v: T) => string): Option<T>[] => values.map((value) => ({ value, label: label(value) }));

export const sentimentOptions = options(sentiments, (v) => sentimentLabels[v]);
export const languageOptions = options(languages, (v) => languageLabels[v]);
export const discoveryOptions = options(discoveryMethods, (v) => discoveryLabels[v]);
export const analysisOptions = options(analysisStatuses, (v) => analysisLabels[v]);
export const sourceOptions: Option[] = sourceCodes.map((value) => ({ value, label: sourceInfo(value).label, icon: sourceInfo(value).icon }));

export const humanise = (value: string) => {
  const text = value.replace(/[_.-]+/g, ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

export const sentimentLabel = (v: string | null | undefined) => (v && v in sentimentLabels ? sentimentLabels[v as Sentiment] : 'Pending');
export const languageLabel = (v: string | null | undefined) => (!v || v === 'unknown' ? 'Unknown' : (languageLabels[v as Language] ?? humanise(v)));
export const discoveryLabel = (v: string) => discoveryLabels[v as DiscoveryMethod] ?? humanise(v);
export const analysisLabel = (v: string) => analysisLabels[v as AnalysisStatus] ?? humanise(v);
export const sourceLabel = (v: string) => sourceInfo(v).label;

export const runStatus: Record<string, { label: string; tone: StatusTone }> = {
  pending: { label: 'Queued', tone: 'pending' },
  running: { label: 'Searching', tone: 'signal' },
  generating: { label: 'Preparing', tone: 'signal' },
  completed: { label: 'Completed', tone: 'positive' },
  failed: { label: 'Failed', tone: 'negative' },
};
export const statusOf = (status: string) => runStatus[status] ?? { label: humanise(status), tone: 'pending' as StatusTone };
export const isActiveRun = (status: string | undefined) => status === 'pending' || status === 'running' || status === 'generating';

export const plural = (n: number, one: string, many = `${one}s`) => `${formatNumber(n)} ${n === 1 ? one : many}`;

export function frequencyLabel(minutes: number) {
  if (minutes <= 0) return 'not scheduled';
  if (minutes === 60) return 'about every hour';
  if (minutes === 1440) return 'about once a day';
  if (minutes % 1440 === 0) return `about every ${minutes / 1440} days`;
  if (minutes > 60 && minutes % 60 === 0) return `about every ${minutes / 60} hours`;
  return `about every ${minutes} minutes`;
}

export function formatDateTime(value: string | null | undefined, timeZone = 'Africa/Lagos') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  }
}

export const mentionTitle = (m: { title: string | null }) => m.title?.trim() || 'Untitled mention';
export const mentionDate = (m: { published_at: string | null; created_at: string }) => m.published_at ?? m.created_at;

/** Normalises a day value, which may arrive as an ISO timestamp at UTC midnight. */
export const dayKey = (day: string) => day.slice(0, 10);

export function dayLabel(day: string) {
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${dayKey(day)}T00:00:00Z`));
}

/** Fills every day in the window so gaps read as zero. */
export function fillDays(points: Array<{ day: string; count: number }>, days = 30, now = new Date()) {
  const counts = new Map<string, number>();
  for (const p of points) counts.set(dayKey(p.day), (counts.get(dayKey(p.day)) ?? 0) + p.count);
  const latest = [...counts.keys()].sort().at(-1);
  const today = now.toISOString().slice(0, 10);
  const end = Date.parse(`${latest && latest > today ? latest : today}T00:00:00Z`);
  const earliest = [...counts.keys()].sort()[0];
  const span = earliest ? Math.max(days, Math.round((end - Date.parse(`${earliest}T00:00:00Z`)) / 86_400_000) + 1) : days;
  return Array.from({ length: Math.min(span, 400) }, (_, i) => {
    const key = new Date(end - (Math.min(span, 400) - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { key, label: dayLabel(key), value: counts.get(key) ?? 0 };
  });
}

export function paragraphs(text: string) {
  return text
    .split(/\n\s*\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Accepts a bare domain and returns an http(s) URL, or null. */
export function normaliseUrl(value: string): string | null {
  const text = value.trim();
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.hostname.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}
