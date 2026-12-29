import { formatDate, formatNaira, formatNumber, formatPercent, sourceInfo, type Option, type StatusTone } from '@mdt/ui';
import { formatDateTime, humanise, plural } from '@mdt/ui/app';

export { formatDate, formatDateTime, formatNaira, formatNumber, humanise, plural };

export const ZONE = 'Africa/Lagos';
/** Africa/Lagos is UTC+1 all year. */
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

export const nairaToKobo = (naira: number) => Math.round(naira * 100);
export const koboToNaira = (kobo: number) => kobo / 100;
export const naira = (kobo: number) => formatNaira(Math.round(kobo));

const usd = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usdSmall = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2, maximumFractionDigits: 4 });
export function formatUsd(micros: number) {
  const dollars = micros / 1_000_000;
  return (dollars > 0 && dollars < 1 ? usdSmall : usd).format(dollars);
}

export const ratio = (value: number | null | undefined) => (value === null || value === undefined ? '—' : formatPercent(value * 100, 1));

export const when = (value: string | null | undefined) => (value ? formatDateTime(value, ZONE) || '—' : '—');
export const date = (value: string | null | undefined) => (value ? formatDate(value, ZONE) || '—' : '—');
/** Postgres dates arrive as UTC midnight and must not shift with the time zone. */
export const day = (value: string | null | undefined) => (value ? formatDate(value, 'UTC') || '—' : '—');

export const toIso = (value: string) => new Date(value).toISOString();

/** Converts a datetime-local value entered in Lagos time to ISO UTC. */
export function lagosInputToIso(value: string): string | undefined {
  if (!value) return undefined;
  const parsed = Date.parse(`${value}${value.length === 16 ? ':00' : ''}Z`);
  return Number.isNaN(parsed) ? undefined : new Date(parsed - LAGOS_OFFSET_MS).toISOString();
}
export function isoToLagosInput(value: string | null | undefined): string {
  if (!value) return '';
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? '' : new Date(parsed + LAGOS_OFFSET_MS).toISOString().slice(0, 16);
}

export function duration(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${s % 60}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export const shortId = (id: string) => id.slice(0, 8);

const labels: Record<string, string> = {
  super_admin: 'Super admin',
  ai_briefings: 'AI briefings',
  monthly_mentions: 'Monthly mentions',
  search_words: 'Search words',
  past_due: 'Past due',
  canceled: 'Cancelled',
  not_set_up: 'Not set up',
  one_time: 'One-time',
  p5: 'Alerts, reports and exports',
  paystack: 'Paystack',
  addon: 'Add-on',
  addons: 'Add-ons',
  unanalysed: 'Not analysed',
  analyzed: 'Analysed',
  en: 'English',
  ha: 'Hausa',
  pcm: 'Nigerian Pidgin',
  yo: 'Yoruba',
  ig: 'Igbo',
  openai: 'OpenAI',
  serpapi: 'SerpApi',
  apify: 'Apify',
  csv: 'CSV',
  xlsx: 'XLSX',
  pdf: 'PDF',
};
export const label = (value: string | null | undefined) => (value ? (labels[value] ?? humanise(value)) : '—');
export const sourceLabel = (code: string) => sourceInfo(code).label;
export const options = <T extends string>(values: readonly T[], name: (v: T) => string = label): Option<T>[] => values.map((value) => ({ value, label: name(value) }));

const tones: Record<string, StatusTone> = {
  active: 'positive', paid: 'positive', completed: 'positive', sent: 'positive', connected: 'positive', accepted: 'positive', rewarded: 'positive', applied: 'positive', available: 'positive', analyzed: 'positive', enabled: 'positive', succeeded: 'positive',
  suspended: 'negative', failed: 'negative', error: 'negative', rejected: 'negative', revoked: 'negative', past_due: 'negative', canceled: 'negative', expired: 'negative',
  running: 'signal', generating: 'signal', sending: 'signal', applying: 'signal',
  pending: 'pending', draft: 'pending', void: 'pending', removed: 'pending', not_set_up: 'pending', skipped: 'pending', unanalysed: 'pending', disabled: 'pending',
  trialing: 'info', open: 'info',
  limited: 'warning', warning: 'warning',
};
export const toneOf = (status: string): StatusTone => tones[status] ?? 'pending';

export const isRunning = (status: string | undefined) => status === 'pending' || status === 'running';
