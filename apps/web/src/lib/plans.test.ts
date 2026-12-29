import { planSchema, type Plan } from '@mdt/api/plans';
import { describe, expect, it } from 'vitest';
import { findPlan, formatFrequency, initialNeeds, planSources, planTagline, shortfalls, sliderRange } from './plans';

const plan = (code: string, n: number, over: Partial<Plan> = {}): Plan =>
  planSchema.parse({
    id: code, code, name: code, description: null, monthly_price_kobo: n * 1000, currency: 'NGN', monthly_mentions: n * 1000,
    search_words: n * 5, seats: n * 2, allowed_sources: ['x', 'smart_search'], check_frequency_minutes: 60, smart_searches_per_month: n,
    ai_briefings_per_month: n, exports_per_month: n, history_retention_days: 30, competitors: n - 1, ...over,
  });

const plans = [plan('enterprise', 5), plan('starter', 1), plan('growth', 2)];

describe('plan finder', () => {
  it('picks the cheapest fitting plan', () => {
    expect(findPlan(plans, { mentions: 500, searchWords: 3, seats: 1, competitors: 0 })?.code).toBe('starter');
    expect(findPlan(plans, { mentions: 500, searchWords: 3, seats: 1, competitors: 1 })?.code).toBe('growth');
    expect(findPlan(plans, { mentions: 2000, searchWords: 10, seats: 4, competitors: 1 })?.code).toBe('growth');
  });

  it('returns null and lists shortfalls when none fits', () => {
    const needs = { mentions: 9000, searchWords: 1, seats: 20, competitors: 0 };
    expect(findPlan(plans, needs)).toBeNull();
    expect(shortfalls(plans[0]!, needs)).toEqual(['mentions', 'seats']);
  });

  it('derives slider ranges that reach past the largest plan', () => {
    expect(sliderRange(plans, 'mentions').max).toBeGreaterThan(5000);
    expect(sliderRange(plans, 'seats')).toMatchObject({ min: 1, step: 1 });
    expect(findPlan(plans, initialNeeds(plans))?.code).toBe('starter');
  });
});

describe('plan display', () => {
  it('hides smart_search from sources', () => {
    expect(planSources(plans[0]!)).toEqual(['rss', 'x']);
  });

  it('replaces dummy descriptions', () => {
    expect(planTagline({ code: 'growth', description: 'Dummy limits' })).not.toMatch(/dummy/i);
    expect(planTagline({ code: 'growth', description: 'For busy teams' })).toBe('For busy teams');
  });

  it('describes collection frequency', () => {
    expect(formatFrequency(60)).toBe('About every hour');
    expect(formatFrequency(1440)).toBe('About once a day');
    expect(formatFrequency(30)).toBe('About every 30 minutes');
  });
});
