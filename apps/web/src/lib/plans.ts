import type { Plan } from '@mdt/api/plans';
import { sources } from './sources';

export type LimitKey =
  | 'monthly_mentions'
  | 'search_words'
  | 'seats'
  | 'check_frequency_minutes'
  | 'smart_searches_per_month'
  | 'ai_briefings_per_month'
  | 'exports_per_month'
  | 'history_retention_days'
  | 'competitors'
  | 'allowed_sources';

export interface LimitRow {
  key: LimitKey;
  label: string;
}

export const limitRows: Record<LimitKey, LimitRow> = {
  monthly_mentions: { key: 'monthly_mentions', label: 'Mentions per month' },
  search_words: { key: 'search_words', label: 'Tracked search words' },
  seats: { key: 'seats', label: 'Team seats' },
  check_frequency_minutes: { key: 'check_frequency_minutes', label: 'Automatic collection' },
  smart_searches_per_month: { key: 'smart_searches_per_month', label: 'Smart searches per month' },
  ai_briefings_per_month: { key: 'ai_briefings_per_month', label: 'Briefings per month' },
  exports_per_month: { key: 'exports_per_month', label: 'Exports per month' },
  history_retention_days: { key: 'history_retention_days', label: 'History kept' },
  competitors: { key: 'competitors', label: 'Competitors' },
  allowed_sources: { key: 'allowed_sources', label: 'Sources' },
};

export const sortPlans = (plans: readonly Plan[]) =>
  plans.map((p) => ({ ...p, description: planTagline(p) })).sort((a, b) => a.monthly_price_kobo - b.monthly_price_kobo);

/** Sources a plan can collect from. `smart_search` is a credit-based feature, not a source. */
export function planSources(plan: Pick<Plan, 'allowed_sources'>) {
  const order = sources.map((s) => s.code);
  const codes = [...new Set([...plan.allowed_sources, 'rss'])].filter((c) => c !== 'smart_search');
  const rank = (c: string) => (order.includes(c) ? order.indexOf(c) : order.length);
  return codes.sort((a, b) => rank(a) - rank(b));
}

const taglines: Record<string, string> = {
  starter: 'For a brand that wants its coverage in one place.',
  growth: 'For teams that follow more conversations and act on them.',
  enterprise: 'For organisations monitoring across many topics and people.',
};

export function planTagline(plan: Pick<Plan, 'code' | 'description'>) {
  const fallback = taglines[plan.code] ?? 'Media monitoring for your team.';
  const text = plan.description?.trim();
  if (!text || /dummy/i.test(text)) return fallback;
  return text.replace(/MyDigitalTome/gi, 'MyDigitalToma');
}

export function formatFrequency(minutes: number) {
  if (minutes <= 0) return 'Not available';
  if (minutes === 60) return 'About every hour';
  if (minutes === 1440) return 'About once a day';
  const unit = (n: number, word: string) => `About every ${Math.round(n * 10) / 10} ${word}`;
  if (minutes % 1440 === 0) return unit(minutes / 1440, 'days');
  if (minutes > 60 && minutes % 30 === 0) return unit(minutes / 60, 'hours');
  return minutes === 1 ? 'About every minute' : unit(minutes, 'minutes');
}

const number = new Intl.NumberFormat('en-NG', { maximumFractionDigits: 0 });

export function limitValue(plan: Plan, key: Exclude<LimitKey, 'allowed_sources'>): string {
  const value = plan[key];
  if (key === 'check_frequency_minutes') return formatFrequency(value);
  if (key === 'history_retention_days') return value > 0 ? `${number.format(value)} days` : 'Not included';
  return value > 0 ? number.format(value) : 'Not included';
}

export interface PlanNeeds {
  mentions: number;
  searchWords: number;
  seats: number;
  competitors: number;
}

export type NeedKey = keyof PlanNeeds;

export const needFields: Record<NeedKey, { label: string; field: 'monthly_mentions' | 'search_words' | 'seats' | 'competitors' }> = {
  mentions: { label: 'Mentions per month', field: 'monthly_mentions' },
  searchWords: { label: 'Search words', field: 'search_words' },
  seats: { label: 'Seats', field: 'seats' },
  competitors: { label: 'Competitors', field: 'competitors' },
};

export function shortfalls(plan: Plan, needs: PlanNeeds): NeedKey[] {
  return (Object.keys(needFields) as NeedKey[]).filter((k) => plan[needFields[k].field] < needs[k]);
}

/** The cheapest plan that covers every need, or null when none does. */
export function findPlan(plans: readonly Plan[], needs: PlanNeeds): Plan | null {
  return sortPlans(plans).find((p) => shortfalls(p, needs).length === 0) ?? null;
}

/** Slider bounds derived from the live plans, reaching past the largest so "none fits" is reachable. */
export function sliderRange(plans: readonly Plan[], key: NeedKey) {
  const largest = Math.max(0, ...plans.map((p) => p[needFields[key].field]));
  const min = key === 'seats' ? 1 : 0;
  const step = key === 'mentions' ? (largest >= 10_000 ? 500 : largest >= 1000 ? 100 : 10) : 1;
  const max = min + Math.max(step, Math.ceil((largest * 1.25 - min + step) / step) * step);
  return { min, max, step };
}

export function initialNeeds(plans: readonly Plan[]): PlanNeeds {
  const first = sortPlans(plans)[0];
  const value = (k: NeedKey) => {
    const { min, step } = sliderRange(plans, k);
    const half = first ? first[needFields[k].field] / 2 : 0;
    return Math.max(min, Math.floor(half / step) * step);
  };
  return { mentions: value('mentions'), searchWords: Math.max(1, value('searchWords')), seats: value('seats'), competitors: 0 };
}
