import { z } from 'zod';

const id = z.union([z.string(), z.number()]).transform(String);
const nid = id.nullish().transform((v) => v ?? null);
const str = z.string();
const nstr = z.string().nullish().transform((v) => v ?? null);
const ts = z.string();
const nts = nstr;
const bool = z.boolean().nullish().transform((v) => v ?? false);
const nbool = z.boolean().nullish().transform((v) => v ?? null);
const numeric = z.union([z.number(), z.string().min(1).transform(Number)]).pipe(z.number());
/** Counts and amounts. Postgres bigint and numeric may arrive as strings. */
const num = numeric.nullish().transform((v) => v ?? 0);
const nnum = numeric.nullish().transform((v) => v ?? null);
const list = <T extends z.ZodType>(item: T) => z.array(item).nullish().transform((v) => v ?? []);
const strings = list(z.string());
const o = z.object;

function parseJson(value: unknown): unknown {
  if (typeof value !== 'string') return value ?? null;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}
/** JSON columns arrive as an object or a JSON string. */
const json = z.unknown().optional().transform(parseJson);

export const staffRoles = ['super_admin', 'support', 'finance'] as const;
export const connectorCodes = ['newsapi', 'rss', 'google_news', 'youtube', 'x', 'instagram', 'facebook'] as const;
export const queues = ['mail', 'billing', 'collection', 'analysis', 'p5', 'automation'] as const;
export const subscriptionStatuses = ['trialing', 'active', 'past_due', 'canceled', 'expired'] as const;
export const usageMetrics = ['monthly_mentions', 'smart_searches', 'ai_briefings', 'exports'] as const;
export const accuracyLanguages = ['en', 'ha', 'pcm', 'yo', 'ig'] as const;
export const accuracySentiments = ['positive', 'negative', 'neutral'] as const;

export type StaffRole = (typeof staffRoles)[number];
export type ConnectorCode = (typeof connectorCodes)[number];
export type Queue = (typeof queues)[number];
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];
export type UsageMetric = (typeof usageMetrics)[number];
export type AccuracyLanguage = (typeof accuracyLanguages)[number];
export type AccuracySentiment = (typeof accuracySentiments)[number];

const staffRole = z.enum(staffRoles);

/** Writes whose result is only an acknowledgement. */
export const ack = z.unknown();
export const message = o({ message: str });

// Auth
export const staffSchema = o({ id, email: str, fullName: str, role: staffRole });
export const loginSchema = z.union([o({ accessToken: str, staff: staffSchema }), o({ totpSetupRequired: z.literal(true), setupToken: str })]);
export const totpSetup = o({ secret: str, otpauthUrl: str });
export const authMe = staffSchema.extend({ totpEnabled: bool });
export const staffRow = o({ id, email: str, full_name: str, role: staffRole, status: str, totp_enabled: bool, created_at: ts });

// Dashboard
export const metrics = o({ organizations: num, users: num, mentions: num, failedCollectionRuns: num });
export const trend = o({ day: ts, organizations: num, users: num, mentions: num });

// Workspaces
export const orgRow = o({ id, name: str, slug: str, status: str, country_code: nstr, created_at: ts, subscription_status: nstr, plan_code: nstr });
export const orgSearch = orgRow.extend({ total: num });
export const orgDetail = o({
  organization: orgRow.extend({ default_language: nstr, trial_ends_at: nts, current_period_end: nts }),
  members: list(o({ role: str, status: str, user_id: id, email: str, full_name: nstr, user_status: nstr })),
  usage: list(o({ metric: str, used: num, period_start: ts })),
});
export const orgStatus = o({ id, name: str, slug: str, status: str });
export const orgUpdated = z.looseObject({ id, name: str, slug: str, status: str, profile: json.optional() });
export const invitation = o({ id, organization_id: id, email: str, role: str, expires_at: ts, accepted_at: nts, revoked_at: nts, created_at: ts });
export const addonGranted = o({ id, starts_at: nts, ends_at: nts });
export const quotaOverride = o({ metric: str, limit_value: num, updated_at: nts });
export const quotaSet = o({ organizationId: id, metric: str, limitValue: num });
export const monitoring = o({
  sources: list(o({ id, connector_code: str, enabled: bool, status: nstr, status_message: nstr, last_checked_at: nts })),
  keywords: list(o({ id, phrase: str, kind: str, language: nstr, country_code: nstr })),
  rssFeeds: list(o({ id, url: str, title: nstr, enabled: bool })),
  facebookPages: list(o({ id, page_url: str, page_name: nstr, enabled: bool })),
  alerts: list(o({ id, name: str, kind: str, phrase: nstr, threshold: nnum, enabled: bool })),
});
export const started = o({ id, status: str });
export const requeued = o({ queued: num });

// Users
export const userRow = o({ id, email: str, full_name: nstr, status: str, email_verified_at: nts, totp_enabled: bool, locked_until: nts, created_at: ts });
export const userSearch = userRow.extend({ total: num });
export const userDetail = userRow.extend({
  failed_login_count: num,
  memberships: list(o({ id, organization_id: id, organization_name: nstr, role: str, status: str })),
  sessions: list(o({ id, user_agent: nstr, ip: nstr, created_at: ts, last_used_at: nts, expires_at: nts })),
});

// Support
export const grant = o({ id, organization_id: id, staff_id: nid, reason: nstr, expires_at: ts, revoked_at: nts, created_at: nts });
export const snapshot = o({
  organizationId: id,
  mentions: list(o({ id, source: str, title: nstr, excerpt: nstr, sentiment: nstr, published_at: nts })),
  runs: list(o({ id, status: str, mentions_saved: num, created_at: ts })),
});

// Billing
export const billingOverview = o({
  provider: str,
  paystackMode: nstr,
  currency: nstr,
  mrrKobo: num,
  payingSubscriptions: num,
  periodDays: num,
  revenueKobo: num,
  payments: num,
  daily: list(o({ day: ts, revenue_kobo: num })),
  byStatus: list(o({ status: str, count: num })),
  byPlan: list(o({ code: str, name: str, subscribers: num })),
  providerPlans: list(o({ provider: str, mode: nstr, plan_code: str, amount_kobo: num, provider_plan_code: nstr, created_at: nts })),
});
export const commerceOverview = o({
  days: num,
  addons: o({ active: num, mrr_kobo: num }),
  revenue: list(o({ kind: str, invoices: num, revenue_kobo: num, discount_kobo: num, tax_kobo: num })),
  referrals: list(o({ status: str, count: num })),
  rewards: list(o({ status: str, months: num })),
});
export const syncedPlan = o({ planCode: str, amountKobo: num, providerPlanCode: nstr, mode: nstr });
export const reconciled = o({ expired: num, linked: num });
export const lifecycle = o({ receipts: num, addonsRenewed: num, addonsFailed: num, addonsExpired: num, rewards: num, notices: num });
export const subscription = o({ id, organization_id: id, organization_name: nstr, status: str, trial_ends_at: nts, current_period_end: nts, provider: nstr, cancel_at_period_end: bool, plan_code: nstr, monthly_price_kobo: num });
export const usage = o({
  usage: list(o({ organization_id: id, metric: str, used: num, period_start: ts })),
  costs: list(o({ organization_id: nid, provider: str, quantity: num, estimated_cost_usd_micros: num })),
});
export const invoice = o({ id, number: nstr, kind: str, description: nstr, discount_kobo: num, tax_kobo: num, coupon_code: nstr, organization_id: id, organization_name: nstr, amount_kobo: num, currency: nstr, status: str, provider: nstr, provider_invoice_id: nstr, period_start: nts, period_end: nts, paid_at: nts, created_at: ts });
export const webhook = o({ id, provider: str, event_id: nstr, payload: json, processed_at: nts, created_at: ts });
export const plan = o({
  id, code: str, name: str, description: nstr, monthly_price_kobo: num, currency: nstr, is_public: bool, updated_at: nts,
  monthly_mentions: num, search_words: num, seats: num, allowed_sources: strings, check_frequency_minutes: num,
  smart_searches_per_month: num, ai_briefings_per_month: num, exports_per_month: num, history_retention_days: num, competitors: num, subscribers: num,
});
export const pack = o({ id, code: str, name: str, description: nstr, metric: str, quantity: num, price_kobo: num, billing_type: str, duration_days: nnum, is_public: bool, created_at: nts, updated_at: nts, active_count: num });
export const addon = o({ id, organization_id: id, organization_name: nstr, code: str, name: str, metric: str, quantity: num, units: num, renewal_price_kobo: nnum, billing_type: str, auto_renew: bool, status: str, starts_at: nts, ends_at: nts, renewal_attempts: num, last_renewal_attempt_at: nts, complimentary: bool });
export const coupon = o({
  id, code: str, description: nstr, discount_type: str, discount_value: num, duration: str, applies_to: str, plan_codes: strings,
  max_redemptions: nnum, first_purchase_only: bool, expires_at: nts, enabled: bool, created_by: nid, created_at: nts, updated_at: nts, redemptions: num, discounted_kobo: num,
});
export const redemption = o({ id, organization_id: id, organization_name: nstr, invoice_id: nid, discount_kobo: num, created_at: ts });
export const referral = o({ id, referrer_organization_id: id, referrer_name: nstr, referred_organization_id: id, referred_name: nstr, status: str, rewarded_at: nts, created_at: ts });
export const reward = o({ id, organization_id: id, organization_name: nstr, referral_id: nid, months: num, status: str, applied_at: nts, last_error: nstr, created_at: ts });
export const commerceSettings = o({
  companyName: str, companyAddress: str, companyEmail: str, companyPhone: str, companyRegistration: str, taxId: str,
  vatRateBps: num, trialDays: nnum, trialPlanCode: str, trialReminderHours: num, renewalReminderDays: num,
  referralsEnabled: bool, referrerRewardMonths: num, referredRewardMonths: num, usageEmailsEnabled: bool, billingEmailsEnabled: bool,
});

// Monitoring
export const connectorHealth = o({ connector_code: str, status: str, message: nstr, checked_at: nts });
export const connector = o({ code: str, configured: bool, enabled: bool, health: connectorHealth.nullish().transform((v) => v ?? null) });
export const connectorCheck = o({ code: str, status: str, message: nstr });
export const cacheCleared = o({ removed: num });
export const feed = o({ id, url: str, title: nstr, enabled: bool, last_fetched_at: nts, last_error: nstr, created_at: nts });
export const run = o({ id, organization_id: id, organization_name: nstr, trigger: nstr, status: str, started_at: nts, finished_at: nts, mentions_saved: num, error_message: nstr, created_at: ts });
export const runDetail = run.extend({ logs: list(o({ id, connector_code: nstr, level: str, message: nstr, created_at: ts })) });
export const smartSearch = o({ id, organization_id: id, query: nstr, sites: strings, status: str, provider: nstr, mentions_saved: num, error_message: nstr, created_by: nid, started_at: nts, finished_at: nts, created_at: ts });
export const competitor = o({ id, organization_id: id, organization_name: nstr, name: str, phrases: strings, enabled: bool, last_collected_at: nts, mentions: num });
export const costs = o({
  periodDays: num,
  byProvider: list(o({ provider: str, estimated_cost_usd_micros: num })),
  topOrganizations: list(o({ organization_id: id, name: nstr, estimated_cost_usd_micros: num })),
});
export const spendLimits = o({
  x: o({
    defaultOrganizationCap: num,
    caps: list(o({ organization_id: nid, organization_name: nstr, monthly_post_cap: num, updated_at: nts })),
    usage: list(o({ organization_id: nid, period_start: ts, posts_read: num })),
  }),
  youtube: o({ dailySearchLimit: num, days: list(o({ day: ts, search_list_used: num, units_used: num })) }),
});

// AI
export const analysis = o({
  configured: bool,
  enabled: bool,
  models: o({ analysis: nstr, briefing: nstr, search: nstr }),
  byStatus: list(o({ status: str, count: num })),
  recentErrors: list(o({ error: nstr, count: num, last_seen: nts })),
});
export const score = o({
  samples: num, scored: num, errors: num,
  sentimentAccuracy: nnum, sentimentMacroF1: nnum, languageAccuracy: nnum, relevanceAccuracy: nnum,
  perSentiment: z.record(z.string(), o({ support: num, precision: nnum, recall: nnum, f1: nnum })).nullish().transform((v) => v ?? {}),
  confusion: z.record(z.string(), z.record(z.string(), num)).nullish().transform((v) => v ?? {}),
});
const accuracyMetrics = z.preprocess(parseJson, o({ overall: score.nullish().transform((v) => v ?? null), byLanguage: z.record(z.string(), score).nullish().transform((v) => v ?? {}) }).nullish()).transform((v) => v ?? { overall: null, byLanguage: {} });
const accuracyTrend = o({ id, model: nstr, sample_count: num, metrics: accuracyMetrics, finished_at: nts });
export const accuracySummary = o({
  configured: bool,
  model: nstr,
  latest: accuracyTrend.nullish().transform((v) => v ?? null),
  trend: list(accuracyTrend),
  customerCorrectionsLast30Days: o({
    byField: list(o({ field: str, count: num })),
    sentimentShifts: list(o({ previous_value: nstr, new_value: nstr, count: num })),
  }),
});
export const sample = o({ id, code: nstr, language: str, text: str, keyword: str, expected_sentiment: str, expected_relevant: bool, enabled: bool, builtin: bool, created_at: nts, updated_at: nts });
export const accuracyRun = o({ id, status: str, model: nstr, languages: strings, max_per_language: num, sample_count: num, processed_count: num, metrics: accuracyMetrics, estimated_cost_usd_micros: num, error_message: nstr, created_by: nid, started_at: nts, finished_at: nts, created_at: ts });
export const accuracyRunDetail = accuracyRun.extend({
  results: list(o({ id, run_id: nid, sample_id: nid, sample_code: nstr, sample_text: nstr, expected_language: nstr, expected_sentiment: nstr, expected_relevant: nbool, predicted_language: nstr, predicted_sentiment: nstr, predicted_relevant: nbool, error_message: nstr, created_at: nts })),
});

// Communications
export const announced = o({ organizations: num, emailsQueued: num });
export const mail = o({ id, organization_id: nid, to_email: str, template: nstr, status: str, attempts: num, last_error: nstr, sent_at: nts, created_at: ts });
export const mailRetried = o({ id, status: str, last_error: nstr });
export const report = o({ id, organization_id: id, organization_name: nstr, trigger: nstr, period_start: ts, period_end: ts, status: str, attempts: num, error_message: nstr, delivered_at: nts, created_at: ts, finished_at: nts });
export const reportResult = o({ id, status: str, error_message: nstr });
export const scheduled = o({ period: str, queued: num });
export const exportJob = o({ id, organization_id: id, organization_name: nstr, format: str, status: str, row_count: nnum, error_message: nstr, created_at: ts, finished_at: nts });

// System
export const system = o({
  environment: str,
  uptimeSeconds: num,
  database: o({ ok: bool, latencyMs: num }),
  integrations: o({ billing: nstr, paystackMode: nstr, openai: bool, mail: nstr, storage: nstr, newsapi: bool, serpapi: bool, youtube: bool, x: bool, apify: bool }),
  queues: z.record(z.string(), o({ waiting: num, active: num, delayed: num, failed: num, completed: num, lastRunAt: nts })),
  backlog: o({ failed_mail: num, pending_analysis: num, failed_reports: num, failed_exports: num, failed_collection_24h: num }),
});
export const failedJobs = z.record(z.string(), list(o({ id, name: str, failedReason: nstr, timestamp: num })));
export const queueAction = o({ queue: str, affected: num });
export const settings = o({ signupEnabled: bool, collectionEnabled: bool, analysisEnabled: bool, autoMonthlyReportsEnabled: bool, disabledConnectors: strings });
export const audit = o({ id, organization_id: nid, actor_type: str, actor_id: nid, action: str, resource_type: nstr, resource_id: nid, ip: nstr, metadata: json, created_at: ts });
export const loginAttempt = o({ id, actor_type: str, email: nstr, ip: nstr, succeeded: bool, created_at: ts });

export type Score = z.output<typeof score>;
export type AccuracyMetrics = z.output<typeof accuracyMetrics>;
