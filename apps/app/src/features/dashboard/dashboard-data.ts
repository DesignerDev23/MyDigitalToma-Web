import type { Dashboard } from '@mdt/api';
import { toSentiment } from '@mdt/ui';
import { sentimentColours, type CategoryDatum } from '../../components/charts';
import { fillDays, sourceLabel } from '../../lib/labels';

const groupLabels: Record<string, string> = { positive: 'Positive', fair: 'Fair', negative: 'Negative', pending: 'Pending' };

export function dashboardCharts(d: Dashboard) {
  const grouped = new Map<string, number>();
  for (const s of d.sentiment) {
    const key = toSentiment(s.sentiment, true);
    grouped.set(key, (grouped.get(key) ?? 0) + s.count);
  }
  const sentiment: CategoryDatum[] = Object.keys(groupLabels)
    .filter((k) => grouped.get(k))
    .map((k) => ({ key: k, label: groupLabels[k]!, value: grouped.get(k)!, colour: sentimentColours[k] }));
  const topics: CategoryDatum[] = d.topics.flatMap((t) => (t.topic ? [{ key: t.topic, label: t.topic, value: t.count }] : []));
  const sources: CategoryDatum[] = d.topSources.map((s) => ({ key: s.source, label: sourceLabel(s.source), value: s.count }));
  const trend = fillDays(d.trend);
  const count = (name: string) => d.sentiment.filter((s) => s.sentiment === name).reduce((a, s) => a + s.count, 0);
  return { sentiment, topics, sources, trend, neutral: count('neutral'), mixed: count('mixed') };
}

export const share = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}% of all mentions` : 'No mentions yet');
