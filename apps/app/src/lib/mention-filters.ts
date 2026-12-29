import { analysisStatuses, discoveryMethods, sentiments, type MentionsQuery } from '@mdt/api';
import { formatDate } from '@mdt/ui';
import { analysisLabel, discoveryLabel, sentimentLabel, sourceLabel } from './labels';

export type MentionFilters = Omit<MentionsQuery, 'cursor' | 'limit'>;
export type FilterKey = keyof MentionFilters;

export const filterKeys: FilterKey[] = ['q', 'sentiment', 'source', 'from', 'to', 'topic', 'discoveryMethod', 'bookmarked', 'analysisStatus', 'tag'];

const oneOf = <T extends string>(values: readonly T[], value: string | null): T | undefined => (value && (values as readonly string[]).includes(value) ? (value as T) : undefined);
const text = (value: string | null, max: number) => {
  const clean = value?.trim().slice(0, max);
  return clean || undefined;
};
const stamp = (value: string | null) => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

/** Reads filters from the address bar, dropping anything the API would reject. */
export function readFilters(params: URLSearchParams): MentionFilters {
  const bookmarked = params.get('bookmarked');
  const filters: MentionFilters = {
    q: text(params.get('q'), 200),
    sentiment: oneOf(sentiments, params.get('sentiment')),
    source: text(params.get('source'), 40),
    from: stamp(params.get('from')),
    to: stamp(params.get('to')),
    topic: text(params.get('topic'), 80),
    discoveryMethod: oneOf(discoveryMethods, params.get('discoveryMethod')),
    bookmarked: bookmarked === 'true' ? true : bookmarked === 'false' ? false : undefined,
    analysisStatus: oneOf(analysisStatuses, params.get('analysisStatus')),
    tag: text(params.get('tag'), 40)?.toLowerCase(),
  };
  for (const key of filterKeys) if (filters[key] === undefined) delete filters[key];
  return filters;
}

export function writeFilters(filters: MentionFilters, base?: URLSearchParams) {
  const params = new URLSearchParams(base);
  for (const key of filterKeys) {
    const value = filters[key];
    if (value === undefined || value === '') params.delete(key);
    else params.set(key, String(value));
  }
  return params;
}

export function mentionsLink(filters: MentionFilters = {}, note?: string) {
  const params = writeFilters(filters);
  if (note) params.set('note', note);
  const search = params.toString();
  return search ? `/mentions?${search}` : '/mentions';
}

export function filterLabel(key: FilterKey, value: string | boolean, timeZone?: string): string {
  switch (key) {
    case 'q':
      return `“${value}”`;
    case 'sentiment':
      return sentimentLabel(String(value));
    case 'source':
      return sourceLabel(String(value));
    case 'from':
      return `From ${formatDate(String(value), String(value).endsWith('T00:00:00.000Z') ? 'UTC' : timeZone)}`;
    case 'to':
      return `To ${formatDate(String(value), String(value).endsWith('T23:59:59.999Z') ? 'UTC' : timeZone)}`;
    case 'topic':
      return `Topic: ${value}`;
    case 'discoveryMethod':
      return discoveryLabel(String(value));
    case 'bookmarked':
      return value ? 'Bookmarked' : 'Not bookmarked';
    case 'analysisStatus':
      return analysisLabel(String(value));
    case 'tag':
      return `#${value}`;
  }
}

/** Where a chart segment leads in Mentions. */
export const drill = {
  sentiment: (value: string | null) => {
    const known = oneOf(sentiments, value);
    return known ? mentionsLink({ sentiment: known }) : mentionsLink({ analysisStatus: 'pending' });
  },
  topic: (topic: string) => mentionsLink({ topic }),
  source: (source: string) => mentionsLink({ source }),
  discovery: (method: string) => mentionsLink({ discoveryMethod: oneOf(discoveryMethods, method) }),
  day: (day: string) => mentionsLink({ from: `${day}T00:00:00.000Z`, to: `${day}T23:59:59.999Z` }),
  search: (q: string, kind: 'language' | 'author') => mentionsLink({ q: q.slice(0, 200) }, kind),
};
