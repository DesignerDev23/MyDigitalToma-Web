import { analysisStatuses, discoveryMethods, languages, sentiments, type AnalysisStatus, type DiscoveryMethod, type Language, type Sentiment } from '@mdt/api';
import { sourceInfo, type Option, type StatusTone } from '@mdt/ui';
import { humanise } from '@mdt/ui/app';

export { dayKey, dayLabel, fillDays, formatDateTime, humanise, normaliseUrl, plural } from '@mdt/ui/app';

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

export function frequencyLabel(minutes: number) {
  if (minutes <= 0) return 'not scheduled';
  if (minutes === 60) return 'about every hour';
  if (minutes === 1440) return 'about once a day';
  if (minutes % 1440 === 0) return `about every ${minutes / 1440} days`;
  if (minutes > 60 && minutes % 60 === 0) return `about every ${minutes / 60} hours`;
  return `about every ${minutes} minutes`;
}

export const mentionTitle = (m: { title: string | null }) => m.title?.trim() || 'Untitled mention';
export const mentionDate = (m: { published_at: string | null; created_at: string }) => m.published_at ?? m.created_at;

export function paragraphs(text: string) {
  return text
    .split(/\n\s*\n|\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}
